-- v18: 근무지 우편번호 (구글 채용 구조화 데이터 postalCode). 등록 화면의 '주소 검색'(다음 우편번호)이 채웁니다.
alter table public.job_posts add column if not exists postal_code text check (postal_code ~ '^\d{5}$');
comment on column public.job_posts.postal_code is '근무지 우편번호(5자리) — 구글 JobPosting postalCode용';

-- proxy_register(대리등록 창구)도 p_posts의 postal_code(5자리일 때만)를 저장하도록 바꿈.
-- 실제 적용본은 Supabase 마이그레이션 proxy_register_postal_code 참고. run.mjs의 zipOf()가 카카오 우편번호 검색으로 채움.
