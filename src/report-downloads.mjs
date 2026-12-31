for (const b of document.querySelectorAll('[data-share]'))
  b.onclick = () => {
    shareTarget = b.dataset.share;
    if (shareTarget === 'bestof') updateShare();
    else if (shareTarget !== 'carousel') showSlide(slides.findIndex((s) => s.id === shareTarget));
    else updateShare();
  };
// The browser controls the save dialog. Only show this after initiating a download.
function offerStar() {
  if ($('dismiss-star').disabled) return;
  const prompt = $('download-thanks');
  $('report-star').hidden = true;
  if ($('social').open) $('social').append(prompt);
  else $('share-help').parentElement.querySelector('.save-row').after(prompt);
  prompt.hidden = false;
}
$('dismiss-star').onclick = () => {
  $('download-thanks').hidden = true;
  $('dismiss-star').disabled = true;
  ($('social').open ? $('save-post') : $('download')).focus({ preventScroll: true });
};
async function exportFile(format, target) {
  if (roastMode() && (format !== 'png' || target !== 'certificate')) return;
  if (exporting) return;
  exporting = true;
  const version = revision,
    snapshot = exportSelection(slides, target),
    caption = captionForSelection();
  try {
    await saving;
    const blob = await prepareExport(snapshot, DATA.year, format, caption, status);
    if (version !== revision)
      throw new Error('Your character changed. Export again to use the latest version.');
    downloadBlob(
      blob,
      'tokenbill-' + DATA.year + '-' + (roastMode() ? 'anonymous-roast' : target) + '.' + format,
    );
    offerStar();
    status(format.toUpperCase() + ' download prepared.');
  } catch (e) {
    status(e.message);
  } finally {
    exporting = false;
  }
}
$('download').onclick = () =>
  exportFile(['bestof', 'carousel'].includes(shareTarget) ? 'pdf' : 'png', shareTarget);
$('bestof').onclick = () => exportFile('pdf', 'bestof');
$('pdf').onclick = () => exportFile('pdf', 'carousel');
$('zip').onclick = () => exportFile('zip', 'carousel');
async function copyText(text, target = status) {
  try {
    if (!navigator.clipboard) throw new Error();
    await navigator.clipboard.writeText(text);
    target('Caption copied.');
  } catch {
    if (!$('social').open) {
      panelGeneration++;
      platform = null;
      prepared = null;
      $('social-title').textContent = 'Copy your caption.';
      $('social-help').textContent = 'Select the text below and copy it for your post.';
      $('prepare-post').hidden = true;
      $('save-post').hidden = true;
      $('continue-post').hidden = true;
      $('social-status').textContent = '';
      $('social').showModal();
    }
    $('post-caption').value = text;
    $('post-caption').focus();
    $('post-caption').select();
    target('Select and copy the caption below.');
  }
}
$('caption').onclick = () => copyText(captionForSelection());
for (const b of document.querySelectorAll('[data-platform]'))
  b.onclick = () => {
    panelGeneration++;
    platform = b.dataset.platform;
    prepared = null;
    $('prepare-post').hidden = false;
    const format = shareFormat(shareTarget, platform);
    $('social-title').textContent =
      'Share your ' +
      (shareTarget === 'bestof' ? 'bill and certificate' : shareTarget) +
      ' on ' +
      (platform === 'x' ? 'X' : platform === 'linkedin' ? 'LinkedIn' : 'Instagram');
    $('post-caption').value = captionForSelection();
    $('social-help').textContent =
      format === 'zip'
        ? 'Download and extract the ZIP, then upload the numbered images in order. Copy the caption below. You review the post before publishing.'
        : format === 'pdf'
          ? 'Download the carousel PDF and attach it as a document to your LinkedIn post. Copy the caption below.'
          : 'Download your ' +
            shareTarget +
            ' image, then attach it to your post with the caption below. You review the post before publishing.';
    $('prepare-post').textContent =
      'Prepare ' +
      (format === 'zip'
        ? 'carousel images · ZIP'
        : format === 'pdf'
          ? 'carousel · PDF'
          : shareTarget + ' · PNG');
    $('continue-post').hidden = true;
    $('save-post').hidden = true;
    $('social-status').textContent = '';
    $('prepare-post').disabled = false;
    $('social').showModal();
    $('prepare-post').click();
  };
$('copy-post').onclick = () =>
  copyText($('post-caption').value, (t) => ($('social-status').textContent = t));
// Social preparation belongs to this dialog only. Closing it must not block a direct download.
$('prepare-post').onclick = async () => {
  if ($('prepare-post').disabled) return;
  $('prepare-post').disabled = true;
  const version = revision,
    generation = panelGeneration,
    intendedPlatform = platform,
    intendedTarget = shareTarget,
    snapshot = exportSelection(slides, shareTarget);
  try {
    await saving;
    const format = shareFormat(intendedTarget, intendedPlatform),
      blob = await prepareExport(
        snapshot,
        DATA.year,
        format,
        $('post-caption').value,
        (t) => ($('social-status').textContent = t),
      );
    if (generation !== panelGeneration) return;
    if (version !== revision) throw new Error('Your report changed. Prepare it again.');
    $('prepare-post').hidden = true;
    prepared = {
      blob,
      name:
        'tokenbill-' +
        DATA.year +
        '-' +
        (roastMode() ? 'anonymous-roast' : intendedTarget) +
        '.' +
        format,
    };
    $('save-post').hidden = false;
    $('continue-post').hidden = false;
    $('continue-post').textContent =
      'Continue to ' +
      (platform === 'x' ? 'X' : platform === 'linkedin' ? 'LinkedIn' : 'Instagram');
    $('social-status').textContent =
      'Ready. Download the file and copy your caption before continuing.';
  } catch (e) {
    if (generation === panelGeneration) $('social-status').textContent = e.message;
  } finally {
    if (generation === panelGeneration) $('prepare-post').disabled = false;
  }
};
$('save-post').onclick = () => {
  if (prepared) {
    downloadBlob(prepared.blob, prepared.name);
    offerStar();
  }
};
$('continue-post').onclick = async () => {
  if (!prepared) return;
  const file = new File([prepared.blob], prepared.name, { type: prepared.blob.type });
  if (
    platform === 'instagram' &&
    prepared.blob.type.startsWith('image/') &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], text: $('post-caption').value });
      $('social-status').textContent =
        'Returned from device sharing. Check your chosen app to confirm posting.';
    } catch (e) {
      $('social-status').textContent =
        e.name === 'AbortError'
          ? 'Sharing cancelled. Your prepared file is still available.'
          : 'Device sharing unavailable. Download your file and upload it in Instagram.';
    }
    return;
  }
  const target = window.open(
    platformUrl(platform, $('post-caption').value),
    '_blank',
    'noopener,noreferrer',
  );
  $('social-status').textContent =
    'Continue in your platform and attach the downloaded file. If no tab opened, allow popups or open the platform yourself.';
};
$('html').onclick = async () => {
  try {
    await saving;
    if (RUNTIME.local) {
      const result = await local('/api/export', { estimate: !!useEstimate() });
      downloadBlob(
        new Blob([result.html], { type: 'text/html' }),
        'tokenbill-' + DATA.year + '.html',
      );
    } else {
      const clone = blankReport.cloneNode(true),
        nonce = document.querySelector('script[nonce]').nonce;
      clone.querySelector('#preferences').textContent = JSON.stringify({
        name: prefs.name,
        avatarId: prefs.avatarId,
        hideMoney: !!prefs.hideMoney,
        estimate: !!useEstimate(),
      }).replaceAll('<', '\\u003c');
      let text = '<!doctype html>' + clone.outerHTML;
      text = text.replace(/<script([^>]*?) nonce=""/g, '<script$1 nonce="' + nonce + '"');
      downloadBlob(new Blob([text], { type: 'text/html' }), 'tokenbill-' + DATA.year + '.html');
    }
    offerStar();
    status('Offline report download prepared.');
  } catch (e) {
    status(e.message);
  }
};
$('print').onclick = () => window.print();
