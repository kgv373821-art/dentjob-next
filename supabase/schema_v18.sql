-- v18: 근무지 우편번호 (구글 채용 구조화 데이터 postalCode). 등록 화면의 '주소 검색'(다음 우편번호)이 채웁니다.
alter table public.job_posts add column if not exists postal_code text check (postal_code ~ '^\d{5}$');
comment on column public.job_posts.postal_code is '근무지 우편번호(5자리) — 구글 JobPosting postalCode용';
