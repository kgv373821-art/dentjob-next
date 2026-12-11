import type { Metadata } from "next";
import Link from "next/link";
import { seoLandingPages } from "@/lib/seoLandingPages";
import { createClient } from "@/lib/supabase/server";
import JobCard from "@/components/JobCard";
import { REGIONS, JOB_TYPES, LAB_SPECIALTIES, EMPLOYMENT_TYPES, isLabJob, regionLabel } from "@/lib/constants";
import { getMyFavoriteIds } from "@/lib/actions/favorites";
import type { JobPost } from "@/lib/types";

type JobSearchParams = {
  region?: string;
  job_type?: string;
  category?: string;
  sort?: string;
  lab_specialty?: string;
  employment_type?: string;
  q?: string;
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<JobSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const { category } = params;
  const isLab = category === "lab";
  // 주소창에 임의 값을 넣어 title·canonical이 만들어지지 않도록 실제 목록에 있는 값만 반영합니다.
  const region = REGIONS.find((r) => r === params.region);
  const job_type = JOB_TYPES.find((t) => t === params.job_type);
  const lab_specialty = LAB_SPECIALTIES.find((s) => s === params.lab_specialty);
  const employment_type = EMPLOYMENT_TYPES.find((t) => t === params.employment_type);
  const filters = [region, job_type, lab_specialty, employment_type].filter(Boolean).join(" · ");
  const query = new URLSearchParams();
  if (category === "lab" || category === "clinic") query.set("category", category);
  if (region) query.set("region", region);
  if (job_type) query.set("job_type", job_type);
  if (lab_specialty) query.set("lab_specialty", lab_specialty);
  if (employment_type) query.set("employment_type", employment_type);
  const canonical = `/jobs${query.size ? `?${query.toString()}` : ""}`;

  if (isLab) {
    return {
      title: filters ? `${filters} 치과기공사·기공소 채용공고` : "치과기공사·기공소 채용공고",
      description: "서울·경기권(인천·수원) 치과기공사, CAD/CAM, 기공소 직원 채용공고를 지역·전문분야·근무형태별로 확인하세요.",
      alternates: { canonical },
    };
  }

  return {
    title: filters ? `${filters} 치과 채용공고` : "채용공고 전체보기",
    description: "서울·경기권(인천·수원) 치과, 치과기공사·기공소 채용공고를 지역·직종·급여별로 검색하세요.",
    alternates: { canonical },
  };
}

const SORTS = [
  { key: "new", label: "오늘 등록" },
  { key: "pay", label: "급여 높은 순" },
  { key: "views", label: "조회수 많은 순" },
  { key: "urgent", label: "긴급 채용" },
] as const;

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<JobSearchParams>;
}) {
  const { region, job_type, category, sort = "new", lab_specialty, employment_type, q } = await searchParams;
  const supabase = await createClient();

  const todayStr = new Date().toISOString().slice(0, 10);
  let query = supabase
    .from("job_posts")
    .select("*, clinics(clinic_name), labs(lab_name)")
    .eq("status", "approved")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .or(`recruit_end_date.is.null,recruit_end_date.gte.${todayStr}`);

  if (region) query = query.eq("region", region);
  if (job_type) query = query.eq("job_type", job_type);
  if (lab_specialty) query = query.eq("lab_specialty", lab_specialty);
  if (employment_type) query = query.eq("employment_type", employment_type);
  if (sort === "urgent") query = query.eq("is_urgent", true);
  if (q) query = query.ilike("title", `%${q}%`);

  query = query.order("is_pinned", { ascending: false }).order("is_premium", { ascending: false });
  if (sort === "pay") query = query.order("pay_min", { ascending: false, nullsFirst: false });
  else if (sort === "views") query = query.order("view_count", { ascending: false });
  else query = query.order("posted_at", { ascending: false, nullsFirst: false });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data }, favoriteIds] = await Promise.all([query.limit(90), getMyFavoriteIds("job_post")]);
  let isSeeker = false;
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    isSeeker = profile?.role === "seeker";
  }
  let jobs = (data || []).map((r) => ({
    ...r,
    clinic_name: (r as unknown as { clinics?: { clinic_name: string } }).clinics?.clinic_name,
    lab_name: (r as unknown as { labs?: { lab_name: string } }).labs?.lab_name,
  })) as JobPost[];
  if (category === "lab") jobs = jobs.filter((j) => isLabJob(j));
  if (category === "clinic") jobs = jobs.filter((j) => !isLabJob(j));
  jobs = jobs.slice(0, 60);

  const qs = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { region, job_type, category, sort, lab_specialty, employment_type, q, ...overrides };
    Object.entries(merged).forEach(([k, v]) => v && params.set(k, v));
    return `/jobs?${params.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-9">
      <div className="mb-4.5 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-2.5">
        <h1 className="text-[21px] font-extrabold tracking-tight">
          {category === "lab" ? "치과기공사 · 기공소 채용공고" : "전체 채용공고"}
        </h1>
        <div className="flex gap-1">
          {SORTS.map((s) => (
            <a
              key={s.key}
              href={qs({ sort: s.key })}
              className={`rounded-sm px-3 py-1.5 text-[12.5px] font-bold ${
                sort === s.key ? "bg-teal text-white" : "text-ink-soft hover:bg-teal-tint hover:text-teal"
              }`}
            >
              {s.label}
            </a>
          ))}
        </div>
      </div>

      <form className="mb-6 flex flex-wrap gap-2.5" action="/jobs">
        <select name="region" defaultValue={region || ""} className="rounded-sm border border-line bg-white px-3 py-2 text-[13px]">
          <option value="">전체 지역</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>
              {regionLabel(r)}
            </option>
          ))}
        </select>
        <select name="job_type" defaultValue={job_type || ""} className="rounded-sm border border-line bg-white px-3 py-2 text-[13px]">
          <option value="">전체 직종</option>
          {JOB_TYPES.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>
        <select
          name="employment_type"
          defaultValue={employment_type || ""}
          className="rounded-sm border border-line bg-white px-3 py-2 text-[13px]"
        >
          <option value="">전체 근무형태</option>
          {EMPLOYMENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={q || ""} placeholder="공고 제목으로 검색" className="rounded-sm border border-line bg-white px-3 py-2 text-[13px]" />
        <input type="hidden" name="category" value={category || ""} />
        <input type="hidden" name="sort" value={sort} />
        <button className="rounded-sm border border-teal px-4 py-2 text-[13px] font-bold text-teal hover:bg-teal-tint">
          검색
        </button>
      </form>

      {category === "lab" && (
        <div className="mb-5 flex flex-wrap gap-1.5">
          {["", ...LAB_SPECIALTIES].map((s) => (
            <a
              key={s || "all"}
              href={qs({ lab_specialty: s || undefined })}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-bold ${
                (lab_specialty || "") === s ? "border-gold bg-gold text-white" : "border-line text-ink-soft hover:border-gold hover:text-gold"
              }`}
            >
              {s || "전체 분야"}
            </a>
          ))}
        </div>
      )}

      {category ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} isLoggedIn={!!user} isFavorited={favoriteIds.includes(job.id)} isSeeker={isSeeker} emphasizeUrgent />
            ))}
          </div>
          {jobs.length === 0 && (
            <p className="py-16 text-center text-ink-soft">조건에 맞는 공고가 없습니다. 조건을 넓혀 다시 검색해보세요.</p>
          )}
        </>
      ) : (
        <>
          {(() => {
            const labJobs = jobs.filter((j) => isLabJob(j));
            const clinicJobs = jobs.filter((j) => !isLabJob(j));
            return (
              <div className="space-y-8">
                <section>
                  <h2 className="mb-3 border-b-2 border-teal pb-1.5 text-[15px] font-extrabold text-teal">
                    치과 채용공고 <span className="font-normal text-ink-soft">({clinicJobs.length})</span>
                  </h2>
                  {clinicJobs.length > 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {clinicJobs.map((job) => (
                        <JobCard key={job.id} job={job} isLoggedIn={!!user} isFavorited={favoriteIds.includes(job.id)} isSeeker={isSeeker} emphasizeUrgent />
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-ink-soft">조건에 맞는 치과 공고가 없습니다.</p>
                  )}
                </section>

                <section>
                  <h2 className="mb-3 border-b-2 border-gold pb-1.5 text-[15px] font-extrabold text-gold">
                    기공소 채용공고 <span className="font-normal text-ink-soft">({labJobs.length})</span>
                  </h2>
                  {labJobs.length > 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {labJobs.map((job) => (
                        <JobCard key={job.id} job={job} isLoggedIn={!!user} isFavorited={favoriteIds.includes(job.id)} isSeeker={isSeeker} emphasizeUrgent />
                      ))}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-ink-soft">조건에 맞는 기공소 공고가 없습니다.</p>
                  )}
                </section>
              </div>
            );
          })()}
        </>
      )}

      {/* 지역·직종별 목록 페이지로 가는 내부 링크 — 구글이 이 페이지들을 찾고 색인하도록 */}
      <nav className="mt-10" aria-label="지역·직종별 채용정보">
        <h2 className="mb-3 text-[14px] font-extrabold text-ink-soft">지역·직종별 채용정보</h2>
        <div className="flex flex-wrap gap-2">
          {seoLandingPages.map((p) => (
            <Link
              key={p.slug}
              href={`/jobs/seo/${p.slug}`}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft hover:border-teal hover:text-teal"
            >
              {p.title}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
