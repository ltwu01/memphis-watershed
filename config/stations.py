"""
Station IDs and river names are real USGS monitoring locations in and
around the Memphis watershed (verified against waterdata.usgs.gov).

Any stations added here are automatically picked up by whole pipeline.
"""

STATIONS = [
    {
        "station_id": "07032000",
        "name": "Mississippi River at Memphis, TN",
        "river": "Mississippi River",
        "latitude": 35.1401,
        "longitude": -90.0568,
    },
    {
        "station_id": "07031820",
        "name": "Wolf River at Mississippi River at Memphis, TN",
        "river": "Wolf River",
        "latitude": 35.1544,
        "longitude": -90.0511,
    },
    {
        "station_id": "07031740",
        "name": "Wolf River at Hollywood Street at Memphis, TN",
        "river": "Wolf River",
        "latitude": 35.1592,
        "longitude": -89.9814,
    },
    {
        "station_id": "07032200",
        "name": "Nonconnah Creek near Germantown, TN",
        "river": "Nonconnah Creek",
        "latitude": 35.0498,
        "longitude": -89.8190,
    },
    {
        "station_id": "07031692",
        "name": "Fletcher Creek at Sycamore View Road",
        "river": "Wolf River (tributary)",
        "latitude": 35.2115,
        "longitude": -89.8144,
    },
]

# USGS parameter codes -> internal field names.
# Not every station reports every parameter; expected and
# handled by clean_data.py.
PARAMETERS = {
    "00010": "water_temp_c",
    "00095": "conductivity_us_cm",
    "00300": "dissolved_oxygen_mg_l",
    "00400": "ph",
    "63680": "turbidity_fnu",
    "00060": "discharge_cfs",
    "00045": "precipitation_in",
    "00020": "air_temp_c",
}

USGS_IV_BASE_URL = "https://waterservices.usgs.gov/nwis/iv/"

STATION_IDS = [s["station_id"] for s in STATIONS]
PARAMETER_CODES = list(PARAMETERS.keys())
