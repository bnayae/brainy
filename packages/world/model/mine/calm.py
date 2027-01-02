"""The official Open Image Denoise library (Apache 2.0), called directly. OIDN is the folder that its release was opened in."""
import ctypes as C
import glob
import os

import numpy as np

LIB = C.CDLL(glob.glob(os.environ.get('OIDN', '.') + '/**/lib/libOpenImageDenoise.so.2', recursive=True)[0])
P = C.c_void_p
for name, back, takes in (
    ('oidnNewDevice', P, [C.c_int]),
    ('oidnCommitDevice', None, [P]),
    ('oidnNewFilter', P, [P, C.c_char_p]),
    ('oidnSetSharedFilterImage', None, [P, C.c_char_p, P, C.c_int] + [C.c_size_t] * 5),
    ('oidnSetFilterBool', None, [P, C.c_char_p, C.c_bool]),
    ('oidnCommitFilter', None, [P]),
    ('oidnExecuteFilter', None, [P]),
    ('oidnGetDeviceError', C.c_int, [P, C.POINTER(C.c_char_p)]),
):
    f = getattr(LIB, name)
    f.restype, f.argtypes = back, takes


def denoise(light, paint, way):
    """A picture of light without its grain. `paint` and `way` say where an edge belongs."""
    device = LIB.oidnNewDevice(1)
    LIB.oidnCommitDevice(device)
    f = LIB.oidnNewFilter(device, b'RT')
    light, paint, way = (np.ascontiguousarray(np.asarray(x, 'f4')) for x in (light, paint, way))
    out = np.zeros_like(light)
    high, wide = light.shape[:2]
    for name, x in ((b'color', light), (b'albedo', paint), (b'normal', way), (b'output', out)):
        LIB.oidnSetSharedFilterImage(f, name, x.ctypes.data, 3, wide, high, 0, 0, 0)
    LIB.oidnSetFilterBool(f, b'hdr', True)
    LIB.oidnCommitFilter(f)
    LIB.oidnExecuteFilter(f)
    wrong = C.c_char_p()
    if LIB.oidnGetDeviceError(device, C.byref(wrong)):
        raise RuntimeError(wrong.value)
    return out
