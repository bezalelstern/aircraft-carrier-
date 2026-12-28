"""Bake C01 corrections into the original 30 Hz rows. See Crew/README.md for credits."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def swing(start, end):
    a, b = unit(start), unit(end)
    return Rotation.from_quat(np.c_[np.cross(a, b), 1 + (a * b).sum(axis=1)])


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def soften(values, floor, radius=.03):
    # Smooth maximum, exactly unchanged outside the transition.
    d = np.clip(values - floor + radius, 0, 2 * radius)
    return np.maximum(values, floor + d * d / (4 * radius))


def refine(info, rows, name):
    bones = info['bones']
    rest = np.array(info['rest'])
    t = np.arange(len(rows)) / info['fps']
    launch = name in ('launch', 'launchR')
    active = 1 if name == 'launchR' else -1
    tension = name in ('tension', 'tensionR')
    for side, sign in [('l', 1), ('r', -1)]:
        indices = [bones.index(b + '_' + side) for b in ('clavicle', 'upperarm', 'lowerarm', 'hand')]
        # Work relative to the ribcage. Unwrap before filtering rotations so
        # smoothing a fast raise cannot reverse the elbow across the sphere.
        turns = []
        for i in indices:
            q = rows[:, i].astype(float)
            q[1:] *= np.cumprod(np.where((q[1:] * q[:-1]).sum(1) < 0, -1, 1))[:, None]
            sigma = 3 if tension else 2.8 if launch else 1.45 if name == 'salute' else .85
            q = gaussian_filter1d(q, sigma, axis=0, mode='nearest' if info['clips'][name].get('once') else 'wrap')
            local = Rotation.from_quat(q)
            turns.append(turns[-1] * local if turns else local)

        c, u, f, hand = turns
        _, shoulder, elbow, wrist = rest[indices]
        upper = u.apply(elbow - shoulder)
        lower = f.apply(wrist - elbow)
        # Elevate the clavicle as the hand rises. The old overhead keys
        # depressed the shoulder, bringing the sleeve through the ear cup.
        high = smooth(((upper + lower)[:, 1] - .02) / .38)
        c = Rotation.from_euler('z', sign * .21 * high[:, None])
        if launch and sign == active:
            # Open the overhead arc to the outside, then reach past the
            # raised knee. Let the shoulder roll forward into the point.
            raise_arm = smooth((t - 1.21) / .33) * smooth((2.76 - t) / .45)
            across = smooth((t - 3.33) / .44) * smooth((6.04 - t) / .56)
            c = Rotation.from_euler('y', (-sign * .64 * across)[:, None]) * c
            sweep = smooth((t - 2.32) / .29) * smooth((3.93 - t) / .48)
            upper[:, 0] += sign * (.091 * raise_arm + .128 * sweep)
            lower[:, 0] -= sign * .079 * sweep
            upper[:, 2] += .105 * across
            lower[:, 2] += .045 * across
            # Median elevation of the right wrist relative to the shoulder,
            # shooter_launch, frames 48:96 every six frames (+/- 3 samples).
            angles = [-6.82, -6.82, -7.79, -6.05, -7.21, -5.19, -2.04, 3.17, 2.43]
            pitch = np.interp(t, np.linspace(3.94, 5.39, len(angles)), np.radians(angles))
            settle = gaussian_filter1d(pitch, 2) * across
            upper[:, 1] += .235 * settle - .037 * across
            lower[:, 1] += .235 * settle + .018 * across
            # Recover outside the coat instead of cutting through it.
            recover = smooth((t - 5.35) / .49) * smooth((6.48 - t) / .51)
            upper[:, 0] += sign * .196 * recover
            upper[:, 2] += .24 * recover
            lower[:, 2] += .11 * recover
        if launch and sign != active:
            balance = smooth((t - 1.84) / .48) * smooth((6.84 - t) / .55)
            upper[:, 2] -= .093 * balance
            lower[:, 2] -= .139 * balance
            lower[:, 0] += sign * .161 * balance
        if name == 'stop':
            c = Rotation.from_euler('y', -sign * .46) * c
            hand = Rotation.from_euler('z', sign * .43) * hand
            # Stagger the crossed wrists in depth and lead with wide elbows.
            upper[:, 0] = sign * .001
            upper[:, 2] = .278 if sign > 0 else .117
            lower[:, 0] = -sign * .216
            lower[:, 1] = .142
            lower[:, 2] = .116 if sign > 0 else .050
        else:
            relaxed = 1
            if launch and sign == active:
                relaxed = smooth((.44 - t) / .22) + smooth((t - 5.67) / .47)
            low = smooth((-upper[:, 1] + .02) / .19)
            upper[:, 0] += relaxed * (sign * soften(sign * upper[:, 0], .087 + .048 * low) - upper[:, 0])
            low *= relaxed
            # Relax the off hand just outside the trouser seam.
            lower[:, 0] = sign * soften(sign * lower[:, 0], .013, .018) * low + lower[:, 0] * (1 - low)
            if (name == 'salute' and sign < 0) or (launch and sign == active):
                # Keep the fingertips at brow height, ahead of the visor.
                salute = smooth((t - .28) / .27) * smooth(((1.52 if launch else 1.97) - t) / .27)
                upper[:, 1] += .023 * salute
                upper[:, 2] += .026 * salute

        if name == 'stop' or tension:
            # Wrap the thumb over the fist while the fingers are closed.
            closed = smooth((t - .35) / .48) * smooth((1.92 - t) / .52) if tension else np.ones_like(t)
            i = bones.index('thumb_01_' + side)
            turn = Rotation.from_euler('z', (-sign * .68 * closed)[:, None])
            q = hand.inv() * turn * hand * Rotation.from_quat(rows[:, i])
            rows[:, i] = np.rint(q.as_quat() * 32767)
            # Flex the second phalanx toward the index knuckle.
            i = bones.index('thumb_02_' + side)
            parent = hand * q
            bend = Rotation.from_euler('x', (-1.18 * closed)[:, None])
            q = parent.inv() * bend * parent * Rotation.from_quat(rows[:, i])
            rows[:, i] = np.rint(q.as_quat() * 32767)

        u = swing(u.apply(elbow - shoulder), upper) * u
        f = swing(f.apply(wrist - elbow), lower) * f
        for i, rotation in zip(indices, (c, c.inv() * u, u.inv() * f, f.inv() * hand)):
            rows[:, i] = np.rint(rotation.as_quat() * 32767)


def bake(source, destination):
    info = json.loads((destination.parent / 'Crew-Motion.json').read_text())
    rows = np.fromfile(source, '<i2').reshape(info['frames'], len(info['bones']) + 1, 4)
    for name, clip in info['clips'].items():
        if name.startswith(('come', 'turn', 'stop', 'salute', 'thumb', 'tension', 'launch')):
            start = clip['start']
            refine(info, rows[start:start + clip['frames']], name)
    rows.tofile(destination)


if __name__ == '__main__':
    bake(*map(Path, sys.argv[1:]))
