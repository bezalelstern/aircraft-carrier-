// Run with Node and FFmpeg (libx264). Supersample to keep crop steps small.
import { spawnSync } from 'node:child_process'
import { SHOTS } from './loading.mjs'
import { fileURLToPath } from 'node:url'
const inputs = [], filters = [], fps = 30, stride = 72, fade = 21
// Repeat the opening view and trim at the same motion phase on both sides of the loop.
for (const [i, [name]] of [...SHOTS, SHOTS[0]].entries()) {
  inputs.push('-i', name + '.webp')
  const zoom = (i % SHOTS.length) % 2 ? '1.10-0.06*on/93' : '1.02+0.08*on/93'
  filters.push(`[${i}:v]scale=4096:2304:force_original_aspect_ratio=increase,crop=4096:2304,format=yuv444p,zoompan=z='${zoom}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=${stride+fade}:fps=${fps}:s=1280x720,setsar=1[v${i}]`)
  if (i) filters.push(`[${i===1?'v0':'m'+(i-1)}][v${i}]xfade=duration=${fade/fps}:offset=${stride*i/fps}[m${i}]`)
}
filters.push(`[m${SHOTS.length}]trim=start_frame=${fade}:end_frame=${stride*SHOTS.length+fade},setpts=PTS-STARTPTS,format=yuv420p[out]`)
const result = spawnSync('ffmpeg', ['-loglevel','error','-y',...inputs,'-filter_complex_threads','2','-filter_complex',filters.join(';'),'-map','[out]','-an','-c:v','libx264','-threads','4','-preset','fast','-crf','22','-g','72','-movflags','+faststart','Loading.mp4'], {cwd:fileURLToPath(new URL('./loading/',import.meta.url)),stdio:'inherit'})
if (result.status !== 0) throw result.error ?? Error('Loading film render failed')
