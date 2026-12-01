// Keep one visible export available until the next export or page reload.
// A real link preserves a deliberate user gesture, including after async PNG creation.
export function createExportDownload({document,URL,Blob,navigator,onError,defer=setTimeout}){
  let currentUrl=null,returnFocus=null,copyText='';
  const $=id=>document.getElementById(id),dialog=$('export-dialog'),link=$('export-download'),open=$('export-open'),image=$('export-preview'),text=$('export-text'),status=$('export-status');
  $('export-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus();});
  $('export-copy').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(copyText);status.textContent='Text copied. Paste it into a text editor and save with the filename above.';}
    catch{status.textContent='Copy is unavailable here. Select the text below and copy it with your keyboard.';text.focus();text.select();}
  });
  link.addEventListener('click',()=>{status.textContent='Save requested. Check your browser’s downloads. If it blocks the save, use Open file or copy the text below.';});
  return function download(content,type,name){
    try{
      const blob=content instanceof Blob?content:new Blob([content],{type});
      if(!blob.size)throw Error('The export is empty. Please try again.');
      const nextUrl=URL.createObjectURL(blob);
      // The previous URL is delayed so a download already in progress can finish.
      if(currentUrl){const previous=currentUrl;defer(()=>URL.revokeObjectURL(previous),60000);}
      currentUrl=nextUrl;returnFocus=document.activeElement;copyText=typeof content==='string'?content:'';
      const isImage=blob.type==='image/png';
      $('export-title').textContent=isImage?'Save your image':'Save your file';
      $('export-filename').textContent=name;
      link.href=nextUrl;link.download=name;link.textContent=isImage?'Download PNG':name.endsWith('.csv')?'Download CSV':'Download backup';
      open.href=nextUrl;open.textContent=isImage?'Open image':'Open file';
      image.hidden=!isImage;if(isImage){image.src=nextUrl;image.alt='Gematria calculation image, ready to save';}else image.removeAttribute('src');
      text.hidden=isImage;text.value=copyText;
      $('export-copy').hidden=isImage;
      status.textContent='Your file is ready. Choose Download to save it. Nothing is uploaded.';
      if(!dialog.open)dialog.showModal();
      link.focus();
    }catch(error){onError(error.message||'This file could not be prepared.');}
  };
}
