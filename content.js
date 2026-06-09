/*
 * Transcript Grab for YouTube v1.1
 * Uses captionTracks from player response + timedtext API
 */
(function() {
  if (window._tgInit) return;
  window._tgInit = true;

  const BTN_ID = 'tg-grab-btn';
  let isInjected = false;
  let protectionObserver = null;

  window._grabTranscript = grabTranscript;

  async function grabTranscript() {
    // Strategy 1: Caption tracks from player response
    try {
      const result = await getCaptionTracks();
      if (result.ok) return result;
    } catch (e) {
      console.log('Caption tracks method failed:', e);
    }

    // Strategy 2: DOM scraping (fallback)
    try {
      const domResult = await scrapeDOMMethod();
      if (domResult.ok) return domResult;
    } catch (e) {
      console.log('DOM scrape failed:', e);
    }

    return { ok: false, err: 'No transcript available' };
  }

  async function getCaptionTracks() {
    // Get video ID
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');
    if (!videoId) return { ok: false };

    // Try to get player response from page
    let playerResponse = window.ytInitialPlayerResponse;
    
    if (!playerResponse) {
      // Try extracting from page HTML
      const html = document.documentElement.innerHTML;
      const match = html.match(/var ytInitialPlayerResponse\s*=\s*(\{.+?\});/s);
      if (match) {
        try { playerResponse = JSON.parse(match[1]); } catch {}
      }
    }

    // If still not found, call player API directly
    if (!playerResponse?.captions) {
      try {
        const apiKey = document.documentElement.innerHTML.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
        const resp = await fetch(`https://www.youtube.com/youtubei/v1/player?key=${apiKey || ''}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: '2.20250101.00.00'
              }
            },
            videoId: videoId
          })
        });
        playerResponse = await resp.json();
      } catch (e) {
        console.log('Player API call failed:', e);
        return { ok: false };
      }
    }

    // Extract caption tracks
    const captionTracks = playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (!captionTracks || captionTracks.length === 0) {
      return { ok: false, err: 'No captions found' };
    }

    // Get first available caption track
    const track = captionTracks[0];
    let baseUrl = track.baseUrl;
    
    // Add json3 format for structured response
    if (!baseUrl.includes('fmt=')) {
      baseUrl += '&fmt=json3';
    }

    // Fetch the transcript
    try {
      const resp = await fetch(baseUrl);
      const data = await resp.json();

      if (!data.events || data.events.length === 0) {
        return { ok: false, err: 'Empty caption data' };
      }

      const lines = [];
      for (const event of data.events) {
        if (!event.segs) continue;
        
        const text = event.segs.map(s => s.utf8 || '').join('').trim();
        if (!text) continue;
        
        const startMs = event.tStartMs || 0;
        const timestamp = formatTimestamp(startMs);
        lines.push(`(${timestamp}) ${text}`);
      }

      if (lines.length === 0) {
        return { ok: false, err: 'No text in captions' };
      }

      return { ok: true, text: lines.join('\n'), n: lines.length };
    } catch (e) {
      console.log('Caption fetch failed:', e);
      return { ok: false };
    }
  }

  function formatTimestamp(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  async function scrapeDOMMethod() {
    // Look for existing transcript panel
    let segments = document.querySelectorAll('ytd-transcript-segment-renderer');
    
    if (segments.length === 0) {
      // Try to open transcript panel
      let transcriptBtn = document.querySelector('button[aria-label="Show transcript"]')
                       || document.querySelector('ytd-video-description-transcript-section-renderer button');

      if (!transcriptBtn) {
        const expandBtn = document.querySelector('tp-yt-paper-button#expand');
        if (expandBtn) {
          expandBtn.click();
          await sleep(500);
          transcriptBtn = document.querySelector('button[aria-label="Show transcript"]');
        }
      }

      if (!transcriptBtn) {
        return { ok: false, err: 'No transcript button' };
      }

      transcriptBtn.click();

      // Wait for segments to load
      const maxWait = 5000;
      const start = Date.now();
      while (Date.now() - start < maxWait) {
        await sleep(300);
        segments = document.querySelectorAll('ytd-transcript-segment-renderer');
        if (segments.length > 0) break;
      }
    }

    if (segments.length === 0) {
      return { ok: false, err: 'Transcript panel empty' };
    }

    const lines = [];
    segments.forEach(seg => {
      const ts = seg.querySelector('.segment-timestamp')?.textContent?.trim() || '';
      const txt = seg.querySelector('.segment-text')?.textContent?.trim()
               || seg.querySelector('yt-formatted-string')?.textContent?.trim() || '';
      if (txt) lines.push(`(${ts}) ${txt}`);
    });

    if (lines.length === 0) {
      return { ok: false, err: 'No text found' };
    }

    return { ok: true, text: lines.join('\n'), n: lines.length };
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function createSVG(type) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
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

  function createBtn() {
    const btn = document.createElement('button');
    btn.id = BTN_ID;
    
    btn.appendChild(createSVG('copy'));
    const span = document.createElement('span');
    span.textContent = 'Grab Transcript';
    btn.appendChild(span);
    
    btn.style.cssText = `
      display: inline-flex !important;
      visibility: visible !important;
      opacity: 1 !important;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 16px;
      margin-left: 8px;
      font-size: 14px;
      font-weight: 500;
      font-family: Roboto, Arial, sans-serif;
      border: none;
      border-radius: 18px;
      cursor: pointer;
      background: linear-gradient(90deg, #065fd4, #0a8dff);
      color: #fff;
      transition: transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 2px 8px rgba(6,95,212,0.3);
      flex-shrink: 0;
      position: relative;
      z-index: 1;
    `;

    btn.onmouseenter = () => {
      if (!btn.disabled) {
        btn.style.transform = 'scale(1.03)';
        btn.style.boxShadow = '0 4px 12px rgba(6,95,212,0.4)';
      }
    };
    btn.onmouseleave = () => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 2px 8px rgba(6,95,212,0.3)';
    };

    btn.onclick = async e => {
      e.preventDefault();
      e.stopPropagation();
      
      const origSvg = btn.querySelector('svg').cloneNode(true);
      const origText = btn.querySelector('span').textContent;
      
      btn.textContent = '';
      const loadingSpan = document.createElement('span');
      loadingSpan.textContent = 'Grabbing...';
      btn.appendChild(loadingSpan);
      btn.disabled = true;
      btn.style.opacity = '0.7';

      const res = await grabTranscript();
      
      btn.textContent = '';
      
      if (res.ok) {
        await navigator.clipboard.writeText(res.text);
        btn.appendChild(createSVG('check'));
        const successSpan = document.createElement('span');
        successSpan.textContent = `Copied ${res.n} lines`;
        btn.appendChild(successSpan);
        btn.style.background = 'linear-gradient(90deg, #1e8e3e, #34a853)';
        btn.style.opacity = '1';
      } else {
        const errorSpan = document.createElement('span');
        errorSpan.textContent = res.err;
        btn.appendChild(errorSpan);
        btn.style.background = '#c5221f';
        btn.style.opacity = '1';
      }

      setTimeout(() => {
        btn.textContent = '';
        btn.appendChild(origSvg);
        const newSpan = document.createElement('span');
        newSpan.textContent = origText;
        btn.appendChild(newSpan);
        btn.style.background = 'linear-gradient(90deg, #065fd4, #0a8dff)';
        btn.disabled = false;
        btn.style.opacity = '1';
      }, 2500);
    };

    return btn;
  }

  function injectButton() {
    if (!location.pathname.startsWith('/watch')) return false;
    if (document.getElementById(BTN_ID)) {
      isInjected = true;
      return true;
    }

    const channelName = document.querySelector('#owner #channel-name a, ytd-video-owner-renderer #channel-name');
    if (!channelName || !channelName.textContent?.trim()) {
      return false;
    }

    const target = document.querySelector('#owner #subscribe-button') 
                || document.querySelector('ytd-subscribe-button-renderer')
                || document.querySelector('#subscribe-button');
    
    if (!target?.parentNode) return false;

    const btn = createBtn();
    target.parentNode.insertBefore(btn, target.nextSibling);
    
    if (protectionObserver) protectionObserver.disconnect();
    
    protectionObserver = new MutationObserver(mutations => {
      mutations.forEach(m => {
        if (m.type === 'childList') {
          m.removedNodes.forEach(node => {
            if (node === btn || node.contains?.(btn)) {
              isInjected = false;
            }
          });
        }
      });
    });
    
    protectionObserver.observe(target.parentNode, { childList: true });
    
    isInjected = true;
    return true;
  }

  let lastUrl = location.href;
  
  function onUrlChange() {
    if (protectionObserver) protectionObserver.disconnect();
    isInjected = false;
    lastUrl = location.href;
    
    setTimeout(() => {
      let attempts = 0;
      const tryInject = () => {
        if (injectButton()) return;
        if (++attempts < 50) setTimeout(tryInject, 200);
      };
      tryInject();
    }, 2000);
  }

  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      onUrlChange();
    }
  });
  
  urlObserver.observe(document.body, { childList: true, subtree: true });

  window.addEventListener('yt-navigate-finish', onUrlChange);

  setInterval(() => {
    if (location.pathname.startsWith('/watch') && !document.getElementById(BTN_ID)) {
      isInjected = false;
      injectButton();
    }
  }, 500);

  setTimeout(onUrlChange, 500);
})();
