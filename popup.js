function createSVG(type) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  
  if (type === 'copy') {
    svg.setAttribute('stroke-width', '2.5');
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', '9');
    rect.setAttribute('y', '9');
    rect.setAttribute('width', '13');
    rect.setAttribute('height', '13');
    rect.setAttribute('rx', '2');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1');
    svg.appendChild(rect);
    svg.appendChild(path);
  } else if (type === 'check') {
    svg.setAttribute('stroke-width', '3');
    const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    polyline.setAttribute('points', '20 6 9 17 4 12');
    svg.appendChild(polyline);
  }
  
  return svg;
}

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('root');
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });

  if (!tab.url?.includes('youtube.com/watch')) {
    const nope = document.createElement('div');
    nope.className = 'nope';
    
    const logoDiv = document.createElement('div');
    logoDiv.className = 'logo';
    logoDiv.appendChild(createSVG('copy'));
    
    const text = document.createElement('p');
    text.textContent = 'Open a YouTube video first';
    
    nope.appendChild(logoDiv);
    nope.appendChild(text);
    root.appendChild(nope);
    return;
  }

  const logoDiv = document.createElement('div');
  logoDiv.className = 'logo';
  logoDiv.appendChild(createSVG('copy'));
  
  const h1 = document.createElement('h1');
  h1.textContent = 'Transcript Grab';
  
  const btn = document.createElement('button');
  btn.id = 'btn';
  btn.appendChild(createSVG('copy'));
  const btnText = document.createElement('span');
  btnText.textContent = ' Grab Transcript';
  btn.appendChild(btnText);
  
  const msg = document.createElement('div');
  msg.id = 'msg';
  
  root.appendChild(logoDiv);
  root.appendChild(h1);
  root.appendChild(btn);
  root.appendChild(msg);

  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = 'Grabbing...';
    msg.textContent = '';

    try {
      const [result] = await browser.tabs.executeScript(tab.id, {
        code: `(async () => {
          if (window._grabTranscript) {
            return await window._grabTranscript();
          }
          return { ok: false, err: 'Extension not loaded - refresh page' };
        })()`
      });

      if (result?.ok) {
        await navigator.clipboard.writeText(result.text);
        btn.textContent = '';
        btn.appendChild(createSVG('check'));
        const doneText = document.createElement('span');
        doneText.textContent = ' Done';
        btn.appendChild(doneText);
        btn.classList.add('ok');
        msg.textContent = result.n + ' lines grabbed';
        setTimeout(() => window.close(), 1200);
      } else {
        throw new Error(result?.err || 'Failed');
      }
    } catch (e) {
      btn.textContent = e.message;
      btn.classList.add('fail');
      setTimeout(() => {
        btn.textContent = '';
        btn.appendChild(createSVG('copy'));
        const retryText = document.createElement('span');
        retryText.textContent = ' Grab Transcript';
        btn.appendChild(retryText);
        btn.classList.remove('fail');
        btn.disabled = false;
      }, 2000);
    }
  };
});
