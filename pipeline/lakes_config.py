"""The lakes LakeWatch tracks, and the names OpenStreetMap may use for them.

`centre` is an approximate [lng, lat] used to pick the right water body when
several share a name. Add a lake here to add it to the whole pipeline.
"""

LAKES = [
    {"id": "ulsoor", "name": "Ulsoor Lake", "locality": "Halasuru", "names": ["ulsoor", "halasuru", "ulsur"], "centre": [77.6205, 12.9825]},
    {"id": "hebbal", "name": "Hebbal Lake", "locality": "Hebbal", "names": ["hebbal"], "centre": [77.5855, 13.0455]},
    {"id": "sankey", "name": "Sankey Tank", "locality": "Sadashivanagar", "names": ["sankey", "gandhada kotikere", "gandhadakotikere"], "centre": [77.5735, 13.0105]},
    {"id": "bellandur", "name": "Bellandur Lake", "locality": "Bellandur", "names": ["bellandur"], "centre": [77.6655, 12.9365]},
    {"id": "varthur", "name": "Varthur Lake", "locality": "Varthur", "names": ["varthur"], "centre": [77.7385, 12.9425]},
    {"id": "agara", "name": "Agara Lake", "locality": "HSR Layout", "names": ["agara"], "centre": [77.6415, 12.9235]},
    {"id": "madiwala", "name": "Madiwala Lake", "locality": "BTM Layout", "names": ["madiwala", "madivala"], "centre": [77.6155, 12.9085]},
    {"id": "nagawara", "name": "Nagawara Lake", "locality": "Nagawara", "names": ["nagawara", "nagavara"], "centre": [77.6185, 13.0425]},
    {"id": "jakkur", "name": "Jakkur Lake", "locality": "Jakkur", "names": ["jakkur"], "centre": [77.6085, 13.0815]},
    {"id": "kaikondrahalli", "name": "Kaikondrahalli Lake", "locality": "Kasavanahalli", "names": ["kaikondrahalli", "kaikondanahalli"], "centre": [77.6795, 12.9125]},
    {"id": "lalbagh", "name": "Lalbagh Lake", "locality": "Lalbagh", "names": ["lalbagh", "lal bagh", "lalbag"], "centre": [77.5865, 12.9485]},
    {"id": "hulimavu", "name": "Hulimavu Lake", "locality": "Hulimavu", "names": ["hulimavu"], "centre": [77.6045, 12.8795]},
]

# Bengaluru bounding box: south, west, north, east
BBOX = (12.82, 77.44, 13.16, 77.80)

YEARS = list(range(2019, 2026))  # 2019 .. 2025
