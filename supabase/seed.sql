-- LakeWatch Bengaluru: SAMPLE seed data (12 lakes). Generated from src/data/lakes.ts.
-- Run after schema.sql. Safe to run again: existing rows are updated.

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('ulsoor', 'Ulsoor Lake', 'Halasuru', extensions.st_setsrid(extensions.st_makepoint(77.6205, 12.9825), 4326), 48.6, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('ulsoor', 2019, 47.2), ('ulsoor', 2020, 47.9), ('ulsoor', 2021, 48.8), ('ulsoor', 2022, 48.1), ('ulsoor', 2023, 47.6), ('ulsoor', 2024, 48.3), ('ulsoor', 2025, 48.6)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('hebbal', 'Hebbal Lake', 'Hebbal', extensions.st_setsrid(extensions.st_makepoint(77.5855, 13.0455), 4326), 58.3, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('hebbal', 2019, 52.1), ('hebbal', 2020, 53.4), ('hebbal', 2021, 55), ('hebbal', 2022, 56.2), ('hebbal', 2023, 55.8), ('hebbal', 2024, 54.6), ('hebbal', 2025, 58.3)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('sankey', 'Sankey Tank', 'Sadashivanagar', extensions.st_setsrid(extensions.st_makepoint(77.5735, 13.0105), 4326), 14.9, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('sankey', 2019, 14.2), ('sankey', 2020, 14.5), ('sankey', 2021, 14.8), ('sankey', 2022, 14.6), ('sankey', 2023, 14.7), ('sankey', 2024, 14.4), ('sankey', 2025, 14.9)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('bellandur', 'Bellandur Lake', 'Bellandur', extensions.st_setsrid(extensions.st_makepoint(77.6655, 12.9365), 4326), 338.5, 'Poor', 'Olive/Brown', 'High', 'Murky', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('bellandur', 2019, 352), ('bellandur', 2020, 349.1), ('bellandur', 2021, 345.6), ('bellandur', 2022, 347.2), ('bellandur', 2023, 342.8), ('bellandur', 2024, 340.3), ('bellandur', 2025, 338.5)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('varthur', 'Varthur Lake', 'Varthur', extensions.st_setsrid(extensions.st_makepoint(77.7385, 12.9425), 4326), 171.2, 'Poor', 'Green', 'High', 'Murky', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('varthur', 2019, 180.4), ('varthur', 2020, 178.9), ('varthur', 2021, 177.5), ('varthur', 2022, 176), ('varthur', 2023, 174.8), ('varthur', 2024, 173.1), ('varthur', 2025, 171.2)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('agara', 'Agara Lake', 'HSR Layout', extensions.st_setsrid(extensions.st_makepoint(77.6415, 12.9235), 4326), 36.8, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('agara', 2019, 34.9), ('agara', 2020, 35.6), ('agara', 2021, 36.2), ('agara', 2022, 36), ('agara', 2023, 35.7), ('agara', 2024, 36.1), ('agara', 2025, 36.8)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('madiwala', 'Madiwala Lake', 'BTM Layout', extensions.st_setsrid(extensions.st_makepoint(77.6155, 12.9085), 4326), 102.4, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('madiwala', 2019, 98.2), ('madiwala', 2020, 99), ('madiwala', 2021, 97.6), ('madiwala', 2022, 96.8), ('madiwala', 2023, 95.1), ('madiwala', 2024, 95.9), ('madiwala', 2025, 102.4)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('nagawara', 'Nagawara Lake', 'Nagawara', extensions.st_setsrid(extensions.st_makepoint(77.6185, 13.0425), 4326), 41.7, 'Fair', 'Green', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('nagawara', 2019, 42.5), ('nagawara', 2020, 42.6), ('nagawara', 2021, 42.9), ('nagawara', 2022, 42.1), ('nagawara', 2023, 41.5), ('nagawara', 2024, 41.2), ('nagawara', 2025, 41.7)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('jakkur', 'Jakkur Lake', 'Jakkur', extensions.st_setsrid(extensions.st_makepoint(77.6085, 13.0815), 4326), 62.5, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('jakkur', 2019, 57.8), ('jakkur', 2020, 58.6), ('jakkur', 2021, 60.1), ('jakkur', 2022, 61), ('jakkur', 2023, 60.4), ('jakkur', 2024, 61.3), ('jakkur', 2025, 62.5)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('kaikondrahalli', 'Kaikondrahalli Lake', 'Kasavanahalli', extensions.st_setsrid(extensions.st_makepoint(77.6795, 12.9125), 4326), 18.9, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('kaikondrahalli', 2019, 17.6), ('kaikondrahalli', 2020, 17.9), ('kaikondrahalli', 2021, 18.4), ('kaikondrahalli', 2022, 18.2), ('kaikondrahalli', 2023, 18.5), ('kaikondrahalli', 2024, 18.6), ('kaikondrahalli', 2025, 18.9)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('lalbagh', 'Lalbagh Lake', 'Lalbagh', extensions.st_setsrid(extensions.st_makepoint(77.5865, 12.9485), 4326), 11.8, 'Good', 'Greenish Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('lalbagh', 2019, 11.1), ('lalbagh', 2020, 11.4), ('lalbagh', 2021, 11.7), ('lalbagh', 2022, 11.5), ('lalbagh', 2023, 11.6), ('lalbagh', 2024, 11.5), ('lalbagh', 2025, 11.8)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('hulimavu', 'Hulimavu Lake', 'Hulimavu', extensions.st_setsrid(extensions.st_makepoint(77.6045, 12.8795), 4326), 52.6, 'Fair', 'Green', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('hulimavu', 2019, 53.9), ('hulimavu', 2020, 53.6), ('hulimavu', 2021, 53.4), ('hulimavu', 2022, 53), ('hulimavu', 2023, 52.7), ('hulimavu', 2024, 52.5), ('hulimavu', 2025, 52.6)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;
