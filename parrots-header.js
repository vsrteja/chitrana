/*
 * Parrot flyby for the header.
 * Plays once on page load: the flock flies from the left end to the right end
 * of the header, behind the logo, at constant speed.
 *
 * The video file is "packed": colour on the top half, transparency (matte) on
 * the bottom half. We combine the two on a canvas so the parrots have a truly
 * transparent background on every browser (Chrome, Safari, Firefox, iOS...).
 */
(function () {
  var host = document.querySelector('.parrot-flight');
  if (!host) return;

  // Respect "reduce motion" settings
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    host.style.display = 'none';
    return;
  }

  var video = host.querySelector('video');
  var canvas = host.querySelector('canvas');
  var ctx = canvas.getContext('2d', { willReadFrequently: true });
  var W, H, frame, out, started = false;

  function setup() {
    W = video.videoWidth;
    H = video.videoHeight / 2;
    canvas.width = W;
    canvas.height = H;
    // used to read both halves of each video frame
    frame = document.createElement('canvas');
    frame.width = W;
    frame.height = H * 2;
    frame.ctx = frame.getContext('2d', { willReadFrequently: true });
    out = ctx.createImageData(W, H);
  }

  function draw() {
    frame.ctx.drawImage(video, 0, 0, W, H * 2);
    var src = frame.ctx.getImageData(0, 0, W, H * 2).data;
    var dst = out.data;
    var half = W * H * 4;
    for (var i = 0; i < half; i += 4) {
      dst[i]     = src[i];
      dst[i + 1] = src[i + 1];
      dst[i + 2] = src[i + 2];
      dst[i + 3] = src[half + i];      // red channel of bottom half = alpha
    }
    ctx.putImageData(out, 0, 0);
  }

  function loop() {
    if (video.ended) return;
    draw();
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop);
    else requestAnimationFrame(loop);
  }

  function go() {
    if (started) return;
    started = true;
    setup();
    // The flight duration always equals the video length, so the wing beats
    // and the travel across the header stay in step.
    host.style.setProperty('--flight-time', video.duration + 's');
    var p = video.play();
    if (p && p.catch) p.catch(function () { host.style.display = 'none'; });
    host.classList.add('is-flying');
    loop();
    video.addEventListener('ended', function () { host.style.display = 'none'; });
  }

  if (video.readyState >= 1) go();
  else video.addEventListener('loadedmetadata', go);
  video.load();
})();
