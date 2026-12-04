// Deploy as an Apps Script web app executing as the folder owner, accessible to Anyone.
// Set FEEDBACK_FOLDER_ID in Project Settings > Script properties first.
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];

function doPost(event) {
  const reply = value => ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  let lock;
  try {
    if (!event || !event.postData || event.postData.contents.length > 7100000) throw new Error('Invalid request');
    const data = JSON.parse(event.postData.contents);
    if (!/^[a-f0-9-]{36}$/.test(data.requestId) || !TYPES.includes(data.type) ||
        typeof data.details !== 'string' || !data.details.trim() || data.details.length > 6000 ||
        typeof data.name !== 'string' || !data.name || data.name.length > 255 ||
        typeof data.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(data.base64) ||
        (data.link && (typeof data.link !== 'string' || data.link.length > 2048 || !/^https?:\/\//.test(data.link)))) {
      throw new Error('Invalid request');
    }
    const bytes = Utilities.base64Decode(data.base64);
    if (!bytes.length || bytes.length > MAX_BYTES) throw new Error('Invalid file size');
    const properties = PropertiesService.getScriptProperties();
    const folderId = properties.getProperty('FEEDBACK_FOLDER_ID');
    if (!folderId) throw new Error('Upload folder is not configured');
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    const folder = DriveApp.getFolderById(folderId);
    // An identical retry returns the previous file, even if the first reply was lost.
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)
      .map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
    const filename = data.requestId + '-' + digest + '-' + data.name.replace(/[\/\\\x00-\x1f]/g, '_');
    const previous = folder.getFilesByName(filename);
    if (previous.hasNext()) {
      const file = previous.next();
      file.setDescription('General feedback\n\n' + data.details + '\n\nLink: ' + (data.link || ''));
      return reply({ ok: true, url: file.getUrl() });
    }
    // Bound storage usage on this anonymous endpoint (default: 100 files/day).
    const day = new Date().toISOString().slice(0, 10);
    const count = properties.getProperty('UPLOAD_DAY') === day ? Number(properties.getProperty('UPLOAD_COUNT') || 0) : 0;
    const limit = Number(properties.getProperty('MAX_UPLOADS_PER_DAY') || 100);
    if (count >= limit) throw new Error('Daily limit reached');
    const file = folder.createFile(Utilities.newBlob(bytes, data.type, filename));
    properties.setProperties({ UPLOAD_DAY: day, UPLOAD_COUNT: String(count + 1) });
    // Preserve the message with the attachment even if the later Google Form request fails.
    file.setDescription('General feedback\n\n' + data.details + '\n\nLink: ' + (data.link || ''));
    // Inherit the folder's permissions; never make submitted files public.
    return reply({ ok: true, url: file.getUrl() });
  } catch (error) {
    console.error(error);
    return reply({ ok: false });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
