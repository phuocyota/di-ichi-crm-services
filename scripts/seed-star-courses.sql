-- Run inside a transaction. Unknown tuition/certificates remain NULL.
ALTER TABLE public.course
  ADD COLUMN IF NOT EXISTS age_range varchar,
  ADD COLUMN IF NOT EXISTS duration varchar,
  ADD COLUMN IF NOT EXISTS output_certificate text,
  ADD COLUMN IF NOT EXISTS orientation text,
  ALTER COLUMN default_tuition_fee DROP NOT NULL;

INSERT INTO public.course
  (code, name, age_range, level, duration, output_certificate, orientation, default_tuition_fee, status)
VALUES
  ('LITTLE-STARS', 'Little Stars', '3 - 5 tuổi', 'LS1 - LS2 - LS3', '5,5 tháng', NULL,
   'Làm quen và hình thành nền tảng tiếng Anh', NULL, 'recruiting'),
  ('BRIGHT-STARS', 'Bright Stars', '6 - 11 tuổi', 'BS1 - BS2 - BS3 - BS4 - BS5', '5,5 tháng', 'Starters -> Movers -> Flyers',
   'Phát triển toàn diện và xây dựng nền tảng', NULL, 'recruiting'),
  ('FUTURE-STARS', 'Future Stars', '12 - 15 tuổi', 'FS1 - FS2 - FS3 - FS4 - FS5 - FS6 - FS7 - FS8', '5,5 tháng', 'KET - PET / Nền tảng IELTS',
   'Tiếng Anh học thuật, thi chứng chỉ', NULL, 'recruiting'),
  ('DI-ICHI-LEADER', 'Di Ichi Leader', '16 - 18+ tuổi', 'LD1 - LD2 - LD3 - LD4', '5,5 tháng', 'IELTS 5.5+ / TOEFL / Cambridge',
   'Luyện thi, chứng chỉ quốc tế, du học & nghề nghiệp', NULL, 'recruiting')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  age_range = EXCLUDED.age_range,
  level = EXCLUDED.level,
  duration = EXCLUDED.duration,
  output_certificate = EXCLUDED.output_certificate,
  orientation = EXCLUDED.orientation,
  updated_at = CURRENT_TIMESTAMP;
