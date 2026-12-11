"use client";

import { useRef, useState } from "react";

// 카카오 우편번호 서비스 — 키 없이 무료로 쓰는 공식 주소 검색 창입니다.
// 옛 주소 t1.daumcdn.net은 2027년부터 막힌다는 안내가 있어 새 주소(t1.kakaocdn.net)를 씁니다.
const POSTCODE_SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

type DaumPostcodeData = { zonecode: string; roadAddress: string; jibunAddress: string };
declare global {
  interface Window {
    daum?: { Postcode: new (opts: { oncomplete: (d: DaumPostcodeData) => void }) => { open: () => void } };
  }
}

function loadPostcode(): Promise<void> {
  if (window.daum?.Postcode) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = POSTCODE_SRC;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("주소 검색을 불러오지 못했습니다."));
    document.head.appendChild(s);
  });
}

const inputClass = "rounded-sm border border-line bg-white px-3 py-2.5 text-[13.5px]";

/** 근무지 주소 + 우편번호. 폼에는 work_address, postal_code 두 값으로 넘어갑니다. */
export default function AddressSearchInput({
  defaultAddress,
  defaultPostalCode,
}: {
  defaultAddress?: string | null;
  defaultPostalCode?: string | null;
}) {
  const addressRef = useRef<HTMLInputElement>(null);
  const [postalCode, setPostalCode] = useState(defaultPostalCode || "");
  const [error, setError] = useState("");

  async function openSearch() {
    setError("");
    try {
      await loadPostcode();
      new window.daum!.Postcode({
        oncomplete: (d) => {
          setPostalCode(d.zonecode);
          if (addressRef.current) {
            addressRef.current.value = `${d.roadAddress || d.jibunAddress} `;
            addressRef.current.focus(); // 건물 동·층 등 상세주소를 바로 이어 쓰도록
          }
        },
      }).open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "주소 검색을 불러오지 못했습니다.");
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <input
          name="postal_code"
          value={postalCode}
          onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
          inputMode="numeric"
          placeholder="우편번호"
          aria-label="우편번호"
          className={`w-[110px] ${inputClass}`}
        />
        <button
          type="button"
          onClick={openSearch}
          className="rounded-sm border border-teal px-3.5 text-[13px] font-bold text-teal hover:bg-teal/10"
        >
          주소 검색
        </button>
      </div>
      <input
        ref={addressRef}
        name="work_address"
        defaultValue={defaultAddress || ""}
        placeholder="근무지 주소 (주소 검색 후 상세주소 입력)"
        className={`w-full ${inputClass}`}
      />
      {error && <p className="text-[12px] text-coral">{error}</p>}
    </div>
  );
}
