import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { attachmentError, attachmentsError, MAX_ATTACHMENT_BYTES } from '../../src/lib/feedback-upload.js';

test('attachment validation accepts screenshots and rejects oversized, empty, and unsupported files', () => {
  assert.equal(attachmentError({type:'image/png',size:100}), '');
  assert.equal(attachmentError({type:'application/pdf',size:MAX_ATTACHMENT_BYTES}), '');
  assert.match(attachmentError({type:'image/png',size:MAX_ATTACHMENT_BYTES+1}), /5 MB/);
  assert.match(attachmentError({type:'image/png',size:0}), /empty/);
  assert.match(attachmentError({type:'text/html',size:100}), /Choose a PNG/);
});

test('Drive handler rejects invalid payloads, saves descriptions, and deduplicates retries', () => {
  const files = new Map(), props = new Map([['FEEDBACK_FOLDER_ID','folder']]);
  let created = 0;
  const context = vm.createContext({ console: {error() {}}, Date,
    ContentService:{MimeType:{JSON:'json'},createTextOutput: text => ({setMimeType:()=>JSON.parse(text)})},
    Utilities:{base64Decode:b=>[...Buffer.from(b,'base64')],newBlob:(bytes,type,name)=>({name}),computeDigest:()=>[1,2],DigestAlgorithm:{SHA_256:'sha256'}},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperties:o=>Object.entries(o).forEach(([k,v])=>props.set(k,v))})},
    LockService:{getScriptLock:()=>({waitLock(){},hasLock:()=>true,releaseLock(){}})},
    DriveApp:{getFolderById:()=>({getFilesByName:name=>({hasNext:()=>files.has(name),next:()=>files.get(name)}),createFile:blob=>{
      created++; const f={getUrl:()=> 'https://drive.google.com/file/d/example',setDescription:d=>{f.description=d;}};
      files.set(blob.name,f);return f;
    }})},
  });
  vm.runInContext(readFileSync(new URL('../../integrations/feedback-drive/Code.gs',import.meta.url),'utf8'),context);
  const send = data => context.doPost({postData:{contents:JSON.stringify(data)}});
  const data={requestId:'12345678-1234-1234-1234-123456789012',name:'screen.png',type:'image/png',base64:'YWJj',details:'A bug',link:''};
  assert.equal(send({...data,type:'text/html'}).ok,false);
  assert.equal(created,0);
  assert.equal(send(data).ok,true);
  assert.equal(send(data).ok,true);
  assert.equal(created,1);
  assert.match([...files.values()][0].description,/A bug/);
  props.set('MAX_UPLOADS_PER_DAY','1');
  assert.equal(send({...data,requestId:'22345678-1234-1234-1234-123456789012'}).ok,false);
  assert.equal(created,1);
});

test('multiple attachments enforce count, individual, and aggregate limits', () => {
  const file = { name: 'screen.png', type: 'image/png', size: MAX_ATTACHMENT_BYTES };
  assert.equal(attachmentsError(Array(4).fill(file)), '');
  assert.match(attachmentsError(Array(5).fill(file)), /20 MB/);
  assert.match(attachmentsError(Array(6).fill({...file, size: 1})), /5 files/);
  assert.match(attachmentsError([{...file, size: MAX_ATTACHMENT_BYTES + 1}]), /5 MB/);
});
