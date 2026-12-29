import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial, ShaderLib} from 'three'
import {aircraftLight, fighterPaint, glazing, hardware} from './aircraft-finish.js'
import {dim} from './hollow.js'

function compile(material) {
  const {vertexShader, fragmentShader} = ShaderLib.standard
  const shader = {vertexShader, fragmentShader, uniforms: {}}
  material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.flightNight, aircraftLight.night)
  assert.match(shader.fragmentShader, /#define FORD_AIRCRAFT/)
  assert.equal(shader.fragmentShader.match(/#include <opaque_fragment>/g)?.length, 1)
  return shader
}

test('I35 inlet shading composes with the all-hour finish once per shared material', () => {
  const skin = new MeshStandardMaterial()
  skin.onBeforeCompile = fighterPaint
  dim(skin)
  dim(skin)
  const {vertexShader, fragmentShader} = compile(skin)
  assert.match(vertexShader, /airframePoint=position/)
  assert.match(fragmentShader, /dot\(vModex,/)
  assert.equal(fragmentShader.match(/float open=1\.-vHollow/g)?.length, 1)
  assert.match(fragmentShader, /float paintWeight=paintBand/)
  assert.doesNotMatch(fragmentShader, /flightSun|contactLight/)
  assert.match(fragmentShader, /normal-nonPerturbedNormal/)
})

test('parked glass retains its existing reflections and has a distinct program', () => {
  const parked = new MeshStandardMaterial(), active = new MeshStandardMaterial()
  let previousCalls = 0
  parked.onBeforeCompile = () => previousCalls++
  glazing(parked)
  glazing(active)
  assert.notEqual(parked.customProgramCacheKey(), active.customProgramCacheKey())
  for (const pane of [parked, active]) {
    const {fragmentShader, uniforms} = compile(pane)
    assert.equal(uniforms.flightSun, aircraftLight.day)
    assert.equal(uniforms.flightEvening, aircraftLight.evening)
    assert.match(fragmentShader, /sunsetPane=exterior\*flightEvening/)
    assert.match(fragmentShader, /mix\(outgoingLight,sunsetCoat,sunsetPane\)/)
    assert.equal(uniforms.flightMoon, aircraftLight.moon)
    assert.match(fragmentShader, /exterior=gl_FrontFacing\?smoothstep/)
    assert.match(fragmentShader, /darkPane=exterior\*flightNight/)
    assert.match(fragmentShader, /mix\(outgoingLight,nightCoat,darkPane\)/)
    assert.match(fragmentShader, /length\(vViewPosition\)/)
    assert.match(fragmentShader, /mix\(outgoingLight,coating,outerPane\)/)
  }
  assert.equal(previousCalls, 1)
})

test('strut and supporting aircraft shaders cannot reuse each other’s program', () => {
  const gear = new MeshStandardMaterial(), body = new MeshStandardMaterial()
  hardware(gear, true)
  hardware(body, false)
  assert.notEqual(gear.customProgramCacheKey(), body.customProgramCacheKey())
  assert.notEqual(compile(gear).fragmentShader, compile(body).fragmentShader)
})
