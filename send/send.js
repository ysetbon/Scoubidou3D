/* Pictures from viewers, delivered to an inbox by FormSubmit (formsubmit.co).
 *
 * GitHub Pages is static files and cannot receive anything, so the form posts to
 * FormSubmit, which emails it on with the pictures attached (10 MB a message).
 *
 * To open the page: submit a form to https://formsubmit.co/<address> once, click
 * the link in the email it sends, and put the random string from that email here.
 * Use the string and never the address itself: this file is public. While it is
 * empty the page says it is not open, and nothing can be sent to anyone.
 */
const INBOX = '';

const MAX_PICTURES = 3;
const MAX_SIDE = 2000;

const $ = (id) => document.getElementById(id);
const form = $('form');
const input = $('files');
const pictures = []; // { file, url }

const say = (text) => { $('msg').textContent = text; };

/* Redraw each picture before it is sent. It keeps three phone photos well under
   the limit, and it drops the hidden data in them, which can include the place
   where the photo was taken. */
async function clean(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; // a see-through PNG would turn black as a JPEG
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!blob) throw new Error('no picture');
  return new File([blob], 'picture.jpg', { type: 'image/jpeg' });
}

function draw() {
  $('shots').replaceChildren(...pictures.map((p, i) => {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.src = p.url;
    img.alt = `Your picture ${i + 1}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove picture ${i + 1}`);
    remove.onclick = () => {
      URL.revokeObjectURL(p.url);
      pictures.splice(pictures.indexOf(p), 1);
      draw();
    };
    li.append(img, remove);
    return li;
  }));
}

let queue = Promise.resolve();
const add = (files) => (queue = queue.then(async () => {
  say('');
  for (const file of files) {
    if (pictures.length === MAX_PICTURES) { say('Three pictures is the most I can take at once.'); break; }
    try {
      const small = await clean(file);
      pictures.push({ file: small, url: URL.createObjectURL(small) });
      draw();
    } catch {
      say("I couldn't open that picture. Try a JPG, a PNG or a screenshot.");
    }
  }
}));

input.addEventListener('change', () => { add([...input.files]); input.value = ''; });

document.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return; // text pasted into a field goes there as usual
  e.preventDefault();
  add(files);
});

const drop = $('drop');
for (const type of ['dragover', 'drop', 'dragleave']) {
  document.addEventListener(type, (e) => {
    if (type !== 'dragleave') e.preventDefault(); // or the browser leaves for the file
    drop.classList.toggle('over', type === 'dragover');
    if (type === 'drop') add([...e.dataTransfer.files]);
  });
}

// Phones have no Ctrl+V, so give them a button where the browser allows one.
if (navigator.clipboard?.read) {
  $('paste').hidden = false;
  $('paste').onclick = async () => {
    try {
      const files = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) files.push(await item.getType(type));
      }
      if (files.length) await add(files);
      else say('There is no copied picture. Copy one first, or choose it.');
    } catch {
      say("I couldn't read the copied picture. Choose it instead.");
    }
  };
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!INBOX) return;
  await queue;
  if (!pictures.length) { say('Add a picture first.'); drop.scrollIntoView({ block: 'center' }); return; }
  // One input per picture, each with its own name, as FormSubmit reads them.
  for (const old of form.querySelectorAll('.out')) old.remove();
  pictures.forEach((p, i) => {
    const out = document.createElement('input');
    out.type = 'file';
    out.className = 'out';
    out.hidden = true;
    out.name = `picture_${i + 1}`;
    const box = new DataTransfer();
    box.items.add(new File([p.file], `picture-${i + 1}.jpg`, { type: 'image/jpeg' }));
    out.files = box.files;
    form.append(out);
  });
  $('send').disabled = true;
  $('send').textContent = 'Sending…';
  form.submit();
});

// Coming back with the Back button can restore the page mid-send.
addEventListener('pageshow', () => {
  $('send').disabled = !INBOX;
  $('send').textContent = 'Send it to me';
});

form.action = INBOX ? `https://formsubmit.co/${encodeURIComponent(INBOX)}` : '';
$('next').value = new URL('./#sent', location.href).href;
$('closed').hidden = !!INBOX;
if (INBOX && location.hash === '#sent') {
  form.hidden = true;
  $('done').hidden = false;
  $('done').focus();
}
$('done').querySelector('a').onclick = (e) => { e.preventDefault(); history.replaceState(null, '', './'); location.reload(); };
