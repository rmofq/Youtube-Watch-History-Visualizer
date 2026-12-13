use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{mpsc, Arc};
use std::time::{Duration, Instant};
use tauri::ipc::Channel;

static CANCELLED: AtomicBool = AtomicBool::new(false);

#[derive(Serialize)]
struct TakeoutFile {
    base64: String,
    directory: String,
    file_name: String,
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = *chunk.get(1).unwrap_or(&0) as u32;
        let b2 = *chunk.get(2).unwrap_or(&0) as u32;
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 63) as usize] as char);
        out.push(TABLE[((triple >> 12) & 63) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((triple >> 6) & 63) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(triple & 63) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

#[tauri::command]
fn read_takeout_file(path: String) -> Result<TakeoutFile, String> {
    let bytes = std::fs::read(&path).map_err(|e| format!("Could not read {path}: {e}"))?;
    let p = Path::new(&path);
    let directory = p
        .parent()
        .map(|parent| parent.to_string_lossy().into_owned())
        .unwrap_or_default();
    let file_name = p
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "takeout.zip".to_string());
    Ok(TakeoutFile {
        base64: base64_encode(&bytes),
        directory,
        file_name,
    })
}

#[tauri::command]
fn cancel_ytdlp_lengths() {
    CANCELLED.store(true, Ordering::SeqCst);
}

#[derive(Clone, Serialize)]
struct LengthProgress {
    done: usize,
    total: usize,
    found: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LengthFetchResult {
    lengths: HashMap<String, u64>,
    unknown_ids: Vec<String>,
    errors: Vec<String>,
}

fn yt_dlp_binary() -> PathBuf {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            for candidate in [
                dir.join("yt-dlp.exe"),
                dir.join("binaries").join("yt-dlp.exe"),
                dir.join("yt-dlp"),
            ] {
                if candidate.exists() {
                    return candidate;
                }
            }
        }
    }
    PathBuf::from("yt-dlp.exe")
}

struct BatchOutcome {
    map: HashMap<String, u64>,
    stderr: String,
    timed_out: bool,
    cancelled: bool,
    spawn_error: Option<String>,
}

fn parse_duration_line(line: &str, map: &mut HashMap<String, u64>) {
    if let Some((id, duration)) = line.trim().split_once('|') {
        if let Ok(seconds) = duration.trim().parse::<f64>() {
            if seconds > 0.0 {
                map.insert(id.trim().to_string(), seconds.round() as u64);
            }
        }
    }
}

fn run_yt_dlp(
    binary: &Path,
    ids: &[String],
    proxy: Option<&str>,
    timeout: Duration,
    on_found: &dyn Fn(usize),
) -> BatchOutcome {
    let mut command = Command::new(binary);
    command
        .arg("--skip-download")
        .arg("--no-warnings")
        .arg("--no-playlist")
        .arg("--ignore-errors")
        .arg("--socket-timeout")
        .arg("10")
        .arg("--retries")
        .arg("2")
        .arg("--print")
        .arg("%(id)s|%(duration)s");
    if let Some(proxy) = proxy {
        command.arg("--proxy").arg(proxy);
    }
    for id in ids {
        command.arg(format!("https://www.youtube.com/watch?v={id}"));
    }
    command.stdout(Stdio::piped()).stderr(Stdio::piped());
    command.env("PYTHONUNBUFFERED", "1");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child: Child = match command.spawn() {
        Ok(child) => child,
        Err(error) => {
            return BatchOutcome {
                map: HashMap::new(),
                stderr: String::new(),
                timed_out: false,
                cancelled: false,
                spawn_error: Some(format!(
                    "Could not start yt-dlp ({}): {error}",
                    binary.display()
                )),
            };
        }
    };

    let (tx, rx) = mpsc::channel::<String>();
    if let Some(stdout) = child.stdout.take() {
        let tx2 = tx.clone();
        std::thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines() {
                match line {
                    Ok(text) => {
                        if tx2.send(text).is_err() {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
        });
    }
    let (err_tx, err_rx) = mpsc::channel::<String>();
    if let Some(mut stderr) = child.stderr.take() {
        std::thread::spawn(move || {
            let mut buf = String::new();
            let _ = stderr.read_to_string(&mut buf);
            let _ = err_tx.send(buf);
        });
    }

    let mut map: HashMap<String, u64> = HashMap::new();
    let started = Instant::now();
    let mut timed_out = false;
    let mut cancelled = false;
    loop {
        match rx.recv_timeout(Duration::from_millis(120)) {
            Ok(line) => {
                parse_duration_line(&line, &mut map);
                on_found(map.len());
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
        }
        if CANCELLED.load(Ordering::SeqCst) {
            cancelled = true;
            let _ = child.kill();
            break;
        }
        if started.elapsed() > timeout {
            timed_out = true;
            let _ = child.kill();
            break;
        }
        match child.try_wait() {
            Ok(Some(_)) => {
                while let Ok(line) = rx.try_recv() {
                    parse_duration_line(&line, &mut map);
                    on_found(map.len());
                }
                break;
            }
            Ok(None) => {}
            Err(_) => break,
        }
    }
    let _ = child.wait();
    let stderr = err_rx.recv_timeout(Duration::from_secs(2)).unwrap_or_default();
    BatchOutcome {
        map,
        stderr,
        timed_out,
        cancelled,
        spawn_error: None,
    }
}

fn is_rate_limited(stderr: &str) -> bool {
    stderr.contains("429")
        || stderr.contains("Sign in to confirm")
        || stderr.to_lowercase().contains("too many requests")
}

fn sleep_cancellable(duration: Duration) -> bool {
    let started = Instant::now();
    while started.elapsed() < duration {
        if CANCELLED.load(Ordering::SeqCst) {
            return true;
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    CANCELLED.load(Ordering::SeqCst)
}

fn fetch_batch(
    binary: &Path,
    ids: &[String],
    proxy: Option<&str>,
    retried: bool,
    depth: usize,
    on_found: &dyn Fn(usize),
) -> (HashMap<String, u64>, Vec<String>) {
    let mut errors: Vec<String> = Vec::new();
    let timeout = Duration::from_secs((45 + ids.len() as u64 * 4).min(300));
    let outcome = run_yt_dlp(binary, ids, proxy, timeout, on_found);
    if let Some(spawn_error) = outcome.spawn_error {
        errors.push(spawn_error);
        return (outcome.map, errors);
    }
    let mut map = outcome.map;
    if outcome.cancelled || CANCELLED.load(Ordering::SeqCst) {
        return (map, errors);
    }

    if is_rate_limited(&outcome.stderr) && !retried {
        let backoff = Duration::from_secs(20 + 20 * depth as u64);
        if sleep_cancellable(backoff) {
            return (map, errors);
        }
        let base = map.len();
        let (retry_map, retry_errors) =
            fetch_batch(binary, ids, proxy, true, depth + 1, &|n| on_found(base + n));
        errors.extend(retry_errors);
        map.extend(retry_map);
        return (map, errors);
    }

    let missing: Vec<String> = ids.iter().filter(|id| !map.contains_key(id.as_str())).cloned().collect();
    let should_bisect =
        ids.len() > 1 && (outcome.timed_out || (map.is_empty() && !missing.is_empty() && depth < 4));
    if should_bisect {
        let mid = ids.len() / 2;
        let (left_map, left_errors) =
            fetch_batch(binary, &ids[..mid], proxy, retried, depth + 1, on_found);
        errors.extend(left_errors);
        map.extend(left_map);
        on_found(map.len());
        if !CANCELLED.load(Ordering::SeqCst) {
            let base = map.len();
            let (right_map, right_errors) = fetch_batch(
                binary,
                &ids[mid..],
                proxy,
                retried,
                depth + 1,
                &|n| on_found(base + n),
            );
            errors.extend(right_errors);
            map.extend(right_map);
            on_found(map.len());
        }
    } else if outcome.timed_out && ids.len() == 1 {
        let snippet: String = outcome.stderr.chars().take(200).collect();
        errors.push(format!("Timed out fetching length for {ids:?}: {snippet}"));
    }
    (map, errors)
}

fn fetch_lengths_blocking(
    ids: Vec<String>,
    proxy: Option<String>,
    on_progress: Channel<LengthProgress>,
) -> Result<LengthFetchResult, String> {
    CANCELLED.store(false, Ordering::SeqCst);
    let mut seen: HashSet<String> = HashSet::new();
    let unique: Vec<String> = ids
        .into_iter()
        .filter(|id| !id.is_empty() && seen.insert(id.clone()))
        .collect();
    let total = unique.len();
    let binary = yt_dlp_binary();
    let mut lengths: HashMap<String, u64> = HashMap::new();
    let mut errors: Vec<String> = Vec::new();
    let mut done = 0usize;

    let proxy_ref = proxy.as_deref();
    for batch in unique.chunks(50) {
        if CANCELLED.load(Ordering::SeqCst) {
            errors.push("Length fetching cancelled.".to_string());
            break;
        }
        let base_done = done;
        let base_found = lengths.len();
        let found_max = Arc::new(AtomicUsize::new(base_found));
        let channel = on_progress.clone();
        let on_found = move |found_in_batch: usize| {
            let target = base_found + found_in_batch;
            let previous = found_max.fetch_max(target, Ordering::SeqCst);
            let found = previous.max(target);
            let done_now = (base_done + (found - base_found)).min(total);
            let _ = channel.send(LengthProgress {
                done: done_now,
                total,
                found,
            });
        };
        let (batch_map, batch_errors) = fetch_batch(&binary, batch, proxy_ref, false, 0, &on_found);
        errors.extend(batch_errors);
        lengths.extend(batch_map);
        done += batch.len();
        let _ = on_progress.send(LengthProgress {
            done,
            total,
            found: lengths.len(),
        });
    }

    let unknown_ids: Vec<String> = unique
        .into_iter()
        .filter(|id| !lengths.contains_key(id))
        .collect();
    Ok(LengthFetchResult {
        lengths,
        unknown_ids,
        errors,
    })
}

#[tauri::command]
async fn fetch_lengths_ytdlp(
    ids: Vec<String>,
    proxy: Option<String>,
    on_progress: Channel<LengthProgress>,
) -> Result<LengthFetchResult, String> {
    tauri::async_runtime::spawn_blocking(move || fetch_lengths_blocking(ids, proxy, on_progress))
        .await
        .map_err(|e| format!("yt-dlp task failed: {e}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_takeout_file,
            fetch_lengths_ytdlp,
            cancel_ytdlp_lengths
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
