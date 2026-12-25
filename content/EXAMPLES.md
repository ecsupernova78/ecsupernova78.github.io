# 콘텐츠 형식 참고

아래는 형식 설명을 위한 예시입니다. 실제 정보를 확인한 뒤 `profile.json`의 해당 배열에 넣습니다. 이 파일은 웹사이트에 배포되지 않습니다.

## 논문

```json
{
  "title": "확인된 논문 제목",
  "field": "Radio astronomy",
  "authors": "논문의 실제 저자 순서",
  "year": "2026",
  "venue": "저널, 권, 페이지 또는 논문 번호",
  "status": "Published",
  "links": [
    { "label": "DOI", "url": "https://doi.org/실제-DOI" },
    { "label": "arXiv", "url": "https://arxiv.org/abs/실제-식별자" }
  ],
  "bibtex": "확인된 BibTeX 원문"
}
```

논문 상태는 확인된 단계에 맞춰 기재합니다. 아직 원고가 없는 계획이나 분석은 `ongoingProjects`에만 넣습니다. 논문과 발표의 `field`에는 실제 분야를 적습니다. `cv.field`와 일치하는 항목만 연구용 CV에도 실립니다.

## 발표

```json
{
  "title": "발표 제목",
  "field": "Radio astronomy",
  "authors": "발표에 기재된 순서대로 적은 전체 저자 명단",
  "date": "20 October 2026",
  "type": "Oral presentation",
  "venue": "학회 공식 명칭",
  "location": "개최 기관 또는 행사장, 도시, 국가",
  "links": [{ "label": "Slides", "url": "assets/documents/talk.pdf" }]
}
```

## 학력 · 연구 경력 · 수상

```json
{
  "title": "학위 또는 직위",
  "period": "확인된 시작 연도 – present",
  "institution": "기관 이름",
  "description": "확인된 부연 설명",
  "links": []
}
```

배열에 입력한 순서대로 표시합니다. 논문·발표·이력은 최신 항목을 위에 두는 것을 기본으로 합니다.
