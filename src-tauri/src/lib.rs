use std::fs;
use std::path::PathBuf;

const DRIVE_FOLDER_NAMES: [&str; 3] = ["Meu Drive", "Google Drive", "GoogleDrive"];
const DB_FOLDER_NAME: &str = "leitura-backup";

fn resolve_db_dir() -> PathBuf {
    // Explicit override via environment variable
    if let Ok(dir) = std::env::var("LEITURA_DB_DIR") {
        let p = PathBuf::from(dir);
        if p.is_absolute() {
            let _ = fs::create_dir_all(&p);
            return p;
        }
    }

    let mut candidates: Vec<PathBuf> = Vec::new();

    // Prefer Google Drive synced folder under the home directory
    if let Some(home) = dirs::home_dir() {
        for name in DRIVE_FOLDER_NAMES {
            candidates.push(home.join(name).join(DB_FOLDER_NAME));
        }
    }

    // Google Drive for Desktop can mount the synced folder on another drive (e.g. G:\Meu Drive)
    #[cfg(windows)]
    for letter in b'A'..=b'Z' {
        let root = PathBuf::from(format!("{}:\\", letter as char));
        if root.exists() {
            for name in DRIVE_FOLDER_NAMES {
                candidates.push(root.join(name).join(DB_FOLDER_NAME));
            }
        }
    }

    for c in candidates {
        // If the parent drive folder exists, use it (create our subfolder)
        if c.parent().map(|p| p.exists()).unwrap_or(false) {
            let _ = fs::create_dir_all(&c);
            carry_over_local_db(&c);
            return c;
        }
    }

    // Fallback: Documents/leitura-backup (user can sync this folder manually)
    let docs = dirs::document_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join(DB_FOLDER_NAME);
    let _ = fs::create_dir_all(&docs);
    carry_over_local_db(&docs);
    docs
}

/// When switching from the previous folder (`~/Documentos/Leitura`) to the
/// new one, copy the existing database and backups so no reading data is lost.
fn carry_over_local_db(target: &std::path::Path) {
    if target.join("reading.db").exists() {
        return;
    }
    let Some(docs) = dirs::document_dir() else { return };
    // Previous folder names used by the app / by manual setup
    let old = ["Leitura", "leitura", "leitura-backup"]
        .into_iter()
        .map(|name| docs.join(name))
        .find(|dir| dir.join("reading.db").exists() && dir != target);
    let Some(old) = old else { return };
    let old_db = old.join("reading.db");
    let _ = fs::copy(&old_db, target.join("reading.db"));
    if let Ok(entries) = fs::read_dir(&old) {
        for entry in entries.flatten() {
            let is_backup = entry
                .file_name()
                .to_str()
                .map(|n| n.starts_with("reading-backup-") && n.ends_with(".db"))
                .unwrap_or(false);
            if is_backup {
                let dest = target.join(entry.file_name());
                if !dest.exists() {
                    let _ = fs::copy(entry.path(), dest);
                }
            }
        }
    }
}

#[tauri::command]
fn get_db_path() -> String {
    let dir = resolve_db_dir();
    let path = dir.join("reading.db");
    path.to_string_lossy().to_string()
}

#[tauri::command]
fn backup_db(db_path: String) -> Result<String, String> {
    let src = PathBuf::from(&db_path);
    if !src.exists() {
        return Err("Banco de dados não encontrado".to_string());
    }
    let dir = src.parent().ok_or("Diretório inválido")?;
    let ts = chrono_like_timestamp();
    let backup_name = format!("reading-backup-{}.db", ts);
    let dest = dir.join(&backup_name);

    // Use rusqlite backup API for a consistent snapshot
    let src_conn = rusqlite::Connection::open(&src).map_err(|e| e.to_string())?;
    let mut dest_conn = rusqlite::Connection::open(&dest).map_err(|e| e.to_string())?;
    let backup = rusqlite::backup::Backup::new(&src_conn, &mut dest_conn).map_err(|e| e.to_string())?;
    backup.step(-1).map_err(|e| e.to_string())?;

    // Keep only last 10 backups
    prune_backups(dir, 10)?;

    Ok(dest.to_string_lossy().to_string())
}

fn chrono_like_timestamp() -> String {
    // Simple local timestamp without extra chrono crate
    use std::time::{SystemTime, UNIX_EPOCH};
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    // Convert to a readable UTC-ish timestamp; good enough for backup file name
    // Format: YYYYMMDD-HHMMSS (manual calc)
    let secs = now as i64;
    // civil_from_days algorithm (UTC)
    let days = secs.div_euclid(86400);
    let day_secs = secs.rem_euclid(86400);
    let (y, m, d) = civil_from_days(days);
    let hh = day_secs / 3600;
    let mm = (day_secs % 3600) / 60;
    let ss = day_secs % 60;
    format!("{:04}{:02}{:02}-{:02}{:02}{:02}", y, m, d, hh, mm, ss)
}

fn civil_from_days(days: i64) -> (i64, i64, i64) {
    // Algorithm from Howard Hinnant
    let z = days + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = (z - era * 146097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as i64;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as i64;
    let y = if m <= 2 { y + 1 } else { y };
    (y, m, d)
}

fn prune_backups(dir: &std::path::Path, keep: usize) -> Result<(), String> {
    let mut backups: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with("reading-backup-") && n.ends_with(".db"))
                .unwrap_or(false)
        })
        .collect();
    backups.sort();
    if backups.len() > keep {
        let to_remove = backups.len() - keep;
        for p in backups.into_iter().take(to_remove) {
            let _ = fs::remove_file(p);
        }
    }
    Ok(())
}

/// Fallback nativo para gravar o PNG do resumo na área de transferência,
/// caso o WebView2 não permita `navigator.clipboard.write` com imagem.
#[tauri::command]
fn copy_image_to_clipboard(png_base64: String) -> Result<(), String> {
    use arboard::{Clipboard, ImageData};
    use base64::Engine;
    use std::borrow::Cow;

    let bytes = base64::engine::general_purpose::STANDARD
        .decode(png_base64)
        .map_err(|e| format!("Imagem inválida: {}", e))?;

    let mut decoder = png::Decoder::new(std::io::Cursor::new(bytes));
    decoder.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
    let mut reader = decoder
        .read_info()
        .map_err(|e| format!("Falha ao ler PNG: {}", e))?;
    let mut buf = vec![0; reader.output_buffer_size()];
    let info = reader
        .next_frame(&mut buf)
        .map_err(|e| format!("Falha ao decodificar PNG: {}", e))?;
    let width = info.width as usize;
    let height = info.height as usize;
    let pixels = &buf[..info.buffer_size()];

    let rgba = match info.color_type {
        png::ColorType::Rgba => pixels.to_vec(),
        png::ColorType::Rgb => pixels
            .chunks_exact(3)
            .flat_map(|p| [p[0], p[1], p[2], 255])
            .collect(),
        other => return Err(format!("Formato de cor PNG não suportado: {:?}", other)),
    };

    let mut clipboard = Clipboard::new().map_err(|e| e.to_string())?;
    clipboard
        .set_image(ImageData {
            width,
            height,
            bytes: Cow::Owned(rgba),
        })
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_db_path,
            backup_db,
            copy_image_to_clipboard
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
