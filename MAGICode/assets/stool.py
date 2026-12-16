import bpy
from bisect import bisect_right
from math import cos, pi, sin
from mathutils import Vector


def source_material(index, gray):
    name = f"M{index:03d}"
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat["source_region"] = index
    mat.diffuse_color = (gray, gray, gray, 1.0)
    return mat


def collection(name, parent):
    result = bpy.data.collections.new(name)
    parent.children.link(result)
    return result


def loft(name, rings, material, target, ribbon_cap=None):
    count = len(rings[0])
    vertices = [point for ring in rings for point in ring]
    faces = []
    for row in range(len(rings) - 1):
        start = row * count
        for j in range(count):
            k = (j + 1) % count
            faces.append((start + j, start + k, start + count + k, start + count + j))
    side_count = len(faces)

    if ribbon_cap is None:
        caps = [tuple(range(count))]
    else:
        flat, arc = ribbon_cap
        far_edge = 2 * flat + arc - 2
        caps = [(j, j + 1, far_edge - j - 1, far_edge - j) for j in range(flat - 1)]
        caps.append(tuple(range(flat - 1, flat + arc)))
        caps.append(tuple(range(far_edge, count)) + (0,))

    last = len(vertices) - count
    faces.extend(tuple(reversed(face)) for face in caps)
    faces.extend(tuple(last + j for j in face) for face in caps)
    lo = [min(point[i] for point in vertices) for i in range(3)]
    hi = [max(point[i] for point in vertices) for i in range(3)]
    center = tuple((a + b) * 0.5 for a, b in zip(lo, hi))
    relative = [tuple(point[i] - center[i] for i in range(3)) for point in vertices]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(relative, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    target.objects.link(obj)
    obj.location = center
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.material_index = 0
        face.use_smooth = face.index < side_count or ribbon_cap is not None
    return obj


class Profile:
    """Shape-preserving cubic interpolation of measured design stations."""

    def __init__(self, stations, rows):
        self.stations = stations
        self.rows = rows
        self.slopes = []
        lengths = [b - a for a, b in zip(stations, stations[1:])]
        for values in zip(*rows):
            secants = [(b - a) / length for a, b, length in zip(values, values[1:], lengths)]
            tangents = [secants[0]]
            for left, right, a, b in zip(secants, secants[1:], lengths, lengths[1:]):
                if left * right <= 0.0:
                    tangents.append(0.0)
                else:
                    w_left = 2.0 * b + a
                    w_right = b + 2.0 * a
                    tangents.append((w_left + w_right) / (w_left / left + w_right / right))
            tangents.append(secants[-1])
            self.slopes.append(tangents)

    def at(self, station):
        index = max(0, min(len(self.stations) - 2, bisect_right(self.stations, station) - 1))
        start, end = self.stations[index:index + 2]
        length = end - start
        t = (station - start) / length
        h00 = (1.0 + 2.0 * t) * (1.0 - t) ** 2
        h01 = t * t * (3.0 - 2.0 * t)
        h10 = t * (1.0 - t) ** 2
        h11 = t * t * (t - 1.0)
        return tuple(
            h00 * a + h01 * b + length * (h10 * slope[index] + h11 * slope[index + 1])
            for a, b, slope in zip(self.rows[index], self.rows[index + 1], self.slopes)
        )

    def samples(self, max_step):
        for start, end in zip(self.stations, self.stations[1:]):
            count = max(2, int((end - start) / max_step) + 1)
            for i in range(count):
                yield self.at(start + (end - start) * i / count)
        yield self.rows[-1]


def seat_station(x, upper, lower, half_width, roll, lift):
    return (x, upper, x, lower, half_width, roll, 0.0, lift)


def back_station(z, inside, outside, half_width, roll, wrap):
    return (inside, z, outside, z, half_width, roll, wrap, 0.0)


def make_shell(material, target):
    # Each station is a transverse section of the same molded part. The two
    # section endpoints turn from the seat faces into the back faces at the neck.
    seat = [
        seat_station(0.24458, 0.6814, 0.6798, 0.1110, 0.012, 0.0014),
        seat_station(0.24430, 0.6855, 0.6764, 0.1270, 0.014, 0.0018),
        seat_station(0.24260, 0.6885, 0.6721, 0.1460, 0.017, 0.0030),
        seat_station(0.23900, 0.6933, 0.6656, 0.1710, 0.021, 0.0041),
        seat_station(0.23300, 0.6967, 0.6608, 0.1890, 0.023, 0.0056),
        seat_station(0.22400, 0.6972, 0.6590, 0.2040, 0.022, 0.0060),
        seat_station(0.20500, 0.6972, 0.65886, 0.2170, 0.023, 0.0062),
        seat_station(0.17200, 0.6969, 0.65886, 0.2220, 0.021, 0.0065),
        seat_station(0.11200, 0.6966, 0.65886, 0.2242, 0.021, 0.0067),
        seat_station(0.02500, 0.6969, 0.65886, 0.2229, 0.022, 0.0064),
        seat_station(-0.0380, 0.6973, 0.65886, 0.2187, 0.022, 0.0060),
        seat_station(-0.0840, 0.6978, 0.6590, 0.2123, 0.023, 0.0054),
        seat_station(-0.1080, 0.6984, 0.6597, 0.2028, 0.024, 0.0044),
        seat_station(-0.1190, 0.6991, 0.6605, 0.1885, 0.022, 0.0035),
        seat_station(-0.1300, 0.7014, 0.6615, 0.1670, 0.019, 0.0025),
        seat_station(-0.1410, 0.7050, 0.6637, 0.1390, 0.016, 0.0020),
    ]
    bend = [
        (-0.1500, 0.7102, -0.1580, 0.6670, 0.1325, 0.016, 0.0025, 0.0020),
        (-0.1580, 0.7157, -0.1790, 0.6800, 0.1320, 0.016, 0.0060, 0.0020),
        (-0.1633, 0.7205, -0.1958, 0.7000, 0.1380, 0.016, 0.0100, 0.0015),
        (-0.1667, 0.7250, -0.2045, 0.7160, 0.1530, 0.017, 0.0175, 0.0010),
    ]
    back = [
        back_station(0.7290, -0.1690, -0.2086, 0.1730, 0.016, 0.031),
        back_station(0.7390, -0.1733, -0.2108, 0.1930, 0.018, 0.043),
        back_station(0.7500, -0.1755, -0.2129, 0.2094, 0.021, 0.052),
        back_station(0.7750, -0.1800, -0.2173, 0.2248, 0.021, 0.063),
        back_station(0.8200, -0.1883, -0.2252, 0.2301, 0.020, 0.064),
        back_station(0.8750, -0.1993, -0.2354, 0.2310, 0.020, 0.063),
        back_station(0.8990, -0.2044, -0.2399, 0.2288, 0.020, 0.062),
        back_station(0.9150, -0.2080, -0.2430, 0.2228, 0.019, 0.057),
        back_station(0.9250, -0.2109, -0.2445, 0.2150, 0.019, 0.050),
        back_station(0.9310, -0.2139, -0.2433, 0.2060, 0.018, 0.045),
        back_station(0.9355, -0.2180, -0.2390, 0.1938, 0.017, 0.043),
        back_station(0.9380, -0.2230, -0.2332, 0.1820, 0.016, 0.041),
        back_station(0.93868, -0.2280, -0.2292, 0.1720, 0.015, 0.039),
    ]
    rows = seat + bend + back
    distances = [0.0]
    for a, b in zip(rows, rows[1:]):
        face_a = Vector((b[0] - a[0], b[1] - a[1]))
        face_b = Vector((b[2] - a[2], b[3] - a[3]))
        distances.append(distances[-1] + 0.5 * (face_a.length + face_b.length))

    flat = 37
    arc = 16
    rings = []
    for xf, zf, xb, zb, width, roll, wrap, lift in Profile(distances, rows).samples(0.005):
        inner_width = width - roll
        seat_half = max(0.0, (xf + xb) * 0.5)
        offset_y = -0.0016 * min(1.0, seat_half / 0.05)
        crown_weight = max(0.0, min(1.0, ((zf + zb) * 0.5 - 0.913) / 0.025))

        def point(y, front_weight):
            q = abs(y) / width
            camber = wrap * (0.74 * q * q + 0.26 * q ** 8)
            crown = crown_weight * (0.0025 * sin(pi * q) ** 2 - 0.0013 * q ** 5)
            front_z = zf + lift * q ** 1.2
            back_z = zb + min(0.00085, lift * 0.18) * q * q
            x = xb + (xf - xb) * front_weight + camber
            z = back_z + (front_z - back_z) * front_weight + crown
            return (x, y + offset_y, z)

        middle = [inner_width * (2.0 * j / (flat - 1) - 1.0) for j in range(flat)]
        ring = [point(y, 1.0) for y in middle]
        for j in range(1, arc):
            angle = pi * j / arc
            ring.append(point(inner_width + roll * sin(angle), (1.0 + cos(angle)) * 0.5))
        ring.extend(point(y, 0.0) for y in reversed(middle))
        for j in range(1, arc):
            angle = pi * j / arc
            ring.append(point(-inner_width - roll * sin(angle), (1.0 - cos(angle)) * 0.5))
        rings.append(ring)
    return loft("Molded_Seat_and_Back", rings, material, target, ribbon_cap=(flat, arc))


def rounded_rectangle(hx, hy, corner_radii, steps=5):
    result = []
    for corner, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        r = min(corner_radii[corner], hx * 0.97, hy * 0.97)
        cx = sx * (hx - r)
        cy = sy * (hy - r)
        for j in range(steps + 1):
            angle = (corner + j / steps) * pi * 0.5
            result.append((cx + r * cos(angle), cy + r * sin(angle)))
    return result


def bar(name, start, end, width, height, material, target, flat=False):
    a, b = Vector(start), Vector(end)
    axis = (b - a).normalized()
    u = Vector((-axis.y, axis.x, 0.0)).normalized()
    v = axis.cross(u)
    if flat:
        section = rounded_rectangle(width * 0.5, height * 0.5, [0.0011] * 4)
    else:
        section = [(width * 0.5 * cos(pi * j / 16), height * 0.5 * sin(pi * j / 16))
                   for j in range(32)]
    rings = [[center + s * u + t * v for s, t in section] for center in (a, b)]
    return loft(name, rings, material, target)


def make_frame(material, target):
    socket_z = 0.662527
    brace_x = {"Rear": -0.1435, "Front": 0.2125}
    brace_z = {"Rear": 0.27585, "Front": 0.2849}
    # Shared foot and socket locations locate all four tapered legs and their rails.
    rows = {
        "Rear": ((-0.1747, 0.2055), (-0.0966, 0.1836), 0.0000),
        "Front": ((0.2183, 0.2150), (0.2042, 0.1902), -0.0025),
    }
    legs = {}
    for row, (foot, socket, y_shift) in rows.items():
        for side, sign in (("L", -1), ("R", 1)):
            lower = Vector((foot[0] + 0.00084 * sign, y_shift + sign * foot[1], 0.0))
            upper = Vector((socket[0] + 0.00084 * sign, y_shift + sign * socket[1], socket_z))
            legs[row, side] = (lower, upper)
            rings = []
            for t in (0.0, 0.25, 0.55, 1.0):
                center = lower.lerp(upper, t)
                hx = 0.00629 + t * 0.00472
                hy = 0.00750 + t * 0.00565
                exterior_x = 1 if row == "Front" else -1
                radii = []
                for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
                    if sx == exterior_x and sy == sign:
                        radii.append(0.78 * hx)
                    elif sx == exterior_x:
                        radii.append(0.25 * hx)
                    else:
                        radii.append(0.14 * hx)
                rings.append([center + Vector((x, y, 0.0))
                              for x, y in rounded_rectangle(hx, hy, radii)])
            loft(f"{row}_Leg_{side}", rings, material, target)

    for row in rows:
        z = brace_z[row]
        a = legs[row, "L"][0].lerp(legs[row, "L"][1], z / socket_z)
        b = legs[row, "R"][0].lerp(legs[row, "R"][1], z / socket_z)
        a.z -= 0.00030
        b.z += 0.00030
        bar(f"{row}_Footrest_Rail", a, b, 0.0138, 0.0135, material, target)
    bar("Footrest_Center_Stretcher",
        (brace_x["Rear"], -0.00045, brace_z["Rear"]),
        (brace_x["Front"], -0.00255, brace_z["Front"]),
        0.0150, 0.01365, material, target)

    # Flat seat mounts curl outward beneath the shell to meet the leg sockets.
    plate_z = socket_z - 0.0040
    plate_half_height = 0.0040
    rail_profiles = {}
    for side, sign in (("L", -1), ("R", 1)):
        rear = legs["Rear", side][1]
        front = legs["Front", side][1]
        x_stations = [rear.x, -0.085, -0.067, -0.050, -0.031, 0.012,
                      0.120, 0.143, 0.161, 0.183, front.x]
        y_stations = [rear.y, sign * 0.171, sign * 0.148, sign * 0.1325,
                      sign * 0.1267, sign * 0.1266, sign * 0.1262,
                      sign * 0.1275, sign * 0.139, sign * 0.163, front.y]
        half_widths = [0.012, 0.013, 0.0132, 0.010, 0.0076, 0.0075,
                       0.0076, 0.0080, 0.0105, 0.015, 0.012]
        if side == "L":
            y_stations[5:10] = [y - d for y, d in zip(y_stations[5:10],
                                                       (0.0008, 0.0012, 0.0015, 0.0023, 0.0035))]
        profile = Profile(x_stations, list(zip(x_stations, y_stations, half_widths)))
        rail_profiles[side] = profile
        rings = []
        for x, y, half_width in profile.samples(0.008):
            section = rounded_rectangle(half_width, plate_half_height, [0.0013] * 4, steps=3)
            rings.append([(x, y + s, plate_z + t) for s, t in section])
        loft(f"Seat_Mount_Rail_{side}", rings, material, target)

    for name, x in (("Rear", -0.0187), ("Front", 0.1260)):
        y_left = rail_profiles["L"].at(x)[1]
        y_right = rail_profiles["R"].at(x)[1]
        bar(f"Seat_Mount_Crossmember_{name}", (x, y_left, plate_z), (x, y_right, plate_z),
            0.0155, plate_half_height * 2.0, material, target, flat=True)


def build():
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"
    asset = collection("WLM-FURN-021", scene.collection)
    shell = source_material(0, 0.58)
    frame = source_material(1, 0.35)
    make_shell(shell, collection("Shell", asset))
    make_frame(frame, collection("Frame", asset))


build()
