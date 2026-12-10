# [회사 가치 성장에 기여할 수 있는 개인 업무성과 및 혁신 목표 - Task1]

---
# Prompt Vault

AI 프롬프트를 한곳에 저장하고 분류·검색·수정·버전 관리할 수 있는 개인용
프롬프트 관리 서비스입니다.

- **서비스 실행해보기:** <https://prompt-vault-beta-five.vercel.app/>
- **기술 스택:** React, TypeScript, Vite, Supabase, Vercel

![Prompt Vault 메인 화면](/images/main.png)
![Prompt Vault 메인 화면](/images/detail.png)

## 1. 프로젝트 개요

업무 환경에서 React와 TypeScript를 충분히 활용하기 어려운 상황을
보완하고, 개인 프로젝트를 통해 관련 기술을 직접 적용하고 학습하기 위해
제작했습니다.

단순한 프롬프트 저장 기능을 넘어 서비스별 분류, 태그, 검색, 복사, 사용
횟수 기록, 수정 이력 관리 기능을 구현하는 것을 목표로 했습니다.

### 주요 목표

- React 컴포넌트와 상태 관리 흐름 이해 및 적용
- TypeScript의 Utility Types, Union & Intersection, Type Guards 활용
- Supabase 데이터와 애플리케이션 데이터 사이의 타입 안정성 확보
- Vercel 배포를 통한 실제 웹 서비스 구성

## 2. KPI 역량 개선 및 적용 내용

이 프로젝트에서 **1단계**는 개념을 앱의 생성·수정, 화면 상태, 외부 데이터 검증에 적용하고 코드와 테스트로 확인할 수 있는 수준을 뜻합니다.

| KPI 미흡 항목 | 미흡 단계에서 보완할 점 | 1단계에서 구현한 것 | 코드 근거 |
| --- | --- | --- | --- |
| **Utility Types** | 데이터 모델에서 입력 타입을 파생하고 수정 가능한 필드를 제한하는 연습 | `Omit`으로 등록 입력에서 ID·사용 통계·타임스탬프를 제외했습니다. `Partial<Pick<…>>`으로 수정 가능한 필드만 골라 선택 사항으로 만들고, `Record`로 카테고리별 집계 키를 정의했습니다. | [도메인 타입](src/types/prompt.ts) · [카테고리 집계](src/App.tsx) |
| **Union & Intersection** | 상태별로 달라지는 값과 기존 모델에 추가되는 정보를 타입으로 표현하는 연습 | `AsyncState<T>`의 `status`를 기준으로 버전 이력의 로딩·성공·오류 UI를 분기합니다. `PromptFilter`는 필터 종류별 필수 값을 정하고, `PromptWithMeta`는 기존 프롬프트에 검색용 `searchText`를 붙입니다. | [상태·검색 타입](src/types/prompt.ts) · [버전 이력 UI](src/components/PromptDetail.tsx) |
| **Custom Type Guards** | 저장소나 API에서 받은 데이터를 실행 시점에 검증하고 타입을 좁히는 연습 | `isPrompt`, `isPromptArray`, `isPromptVersionArray`로 Supabase 응답과 브라우저 저장 데이터를 검증합니다. 예상과 다른 데이터는 정상 목록에 넣지 않고 오류로 처리합니다. | [데이터 검증](src/lib/repository.ts) · [타입 가드 테스트](src/types/prompt.test.ts) |

- **React**
    - 기능별 컴포넌트 분리, 인증·입력·저장 상태에 따른 UI 갱신
    - `src/App.tsx`, `src/components/PromptEditor.tsx`
- **TypeScript - Utility Types**
    - `Omit`, `Partial`, `Pick`, `Record`를 활용해 생성·수정 데이터와 분류별 집계 타입 정의
    - `src/types/prompt.ts`, `src/App.tsx`
- **TypeScript - Union & Intersection**
    - 비동기 상태를 상태별 유니온으로 표현하고 검색용 속성을 기존 데이터 타입과 결합
    - `src/types/prompt.ts`, `src/components/PromptDetail.tsx`
- **TypeScript - Custom Type Guards**
    - Supabase 및 localStorage에서 읽은 프롬프트·버전 데이터 구조 검증
    - `src/lib/repository.ts`, `src/types/prompt.test.ts`

### 2.1 Utility Types

생성 데이터와 수정 데이터의 필드 차이를 명확히 하기 위해 Utility Types를
적용했습니다.

- `Omit`: 생성 시 별도 처리하는 필드 제외
- `Partial<Pick<...>>`: 수정 가능한 필드만 선택하고 선택 속성으로 구성
- `Record`: 카테고리별 개수 등 키 기반 데이터 표현

<!-- 이미지 삽입 위치: prompt.ts의 Utility Types 정의 코드 캡처 -->
<!-- ![Utility Types 적용 코드](docs/images/utility-types.png) -->

### 2.2 Union & Intersection

비동기 작업의 로딩·성공·실패 상태를 Union Type으로 표현해 상태별 데이터
사용 조건을 명확히 했습니다. 또한 기존 프롬프트 데이터에 검색용 속성을
결합하는 방식으로 Intersection Type을 적용했습니다.

<!-- 이미지 삽입 위치: AsyncState, PromptFilter, PromptWithMeta 타입 정의 코드 캡처 -->
<!-- ![Union 및 Intersection 적용 코드](docs/images/union-intersection.png) -->

### 2.3 Custom Type Guards

외부 저장소에서 읽은 데이터는 타입 선언만으로 실제 구조가 보장되지
않으므로, 사용 전에 구조를 검사하도록 Type Guard를 적용했습니다.

- 프롬프트 단일 데이터 검증
- 프롬프트 배열 검증
- 프롬프트 버전 배열 검증

<!-- 이미지 삽입 위치: repository.ts의 Type Guard 적용 코드 캡처 -->
<!-- ![Custom Type Guard 적용 코드](docs/images/type-guards.png) -->

### 2.4 React

화면과 기능을 역할에 따라 나누고, 사용자 입력 및 저장 결과에 따라 화면
상태가 변경되도록 구성했습니다.

- 인증 상태에 따른 화면 분기
- 프롬프트 목록 및 상세 정보 표시
- 입력값 관리와 유효성 확인
- 저장 및 수정 결과에 따른 UI 갱신

<!-- 이미지 삽입 위치: PromptEditor 컴포넌트 또는 React 상태 관리 코드 캡처 -->
<!-- ![React 컴포넌트 적용 코드](docs/images/react-components.png) -->

## 3. 주요 기능

| 기능 | 설명 |
| --- | --- |
| 프롬프트 등록 및 수정 | 프롬프트 정보 등록 및 수정 |
| 서비스별 분류 | 사용 중인 AI 서비스 기준 분류 |
| 카테고리 및 태그 | 목적에 따른 분류 및 태그 관리 |
| 검색 | 저장된 프롬프트 검색 |
| 복사 | 프롬프트 내용을 클립보드로 복사 |
| 사용 횟수 | 프롬프트 사용 횟수 기록 |
| 버전 관리 | 수정 이력 확인 및 이전 버전 복원 |
| 삭제 | 불필요한 프롬프트 삭제 |

<!-- 이미지 삽입 위치: 프롬프트 목록 화면 캡처 -->
<!-- ![프롬프트 목록](docs/images/prompt-list.png) -->
<!-- 이미지 삽입 위치: 프롬프트 등록/수정 화면 캡처 -->
<!-- ![프롬프트 편집 화면](docs/images/prompt-editor.png) -->
<!-- 이미지 삽입 위치: 프롬프트 상세 및 버전 이력 화면 캡처 -->
<!-- ![프롬프트 버전 관리](docs/images/prompt-history.png) -->

## 4. 시스템 구성

```mermaid
flowchart TD
    A[사용자] --> B[React + TypeScript]
    B --> C[화면 및 상태 관리]
    C --> D[Repository Layer]
    D --> E[Type Guard]
    E --> F[Supabase]
    F --> G[PostgreSQL]
    B --> H[localStorage]
    I[Vercel] --> B
```

- **Frontend:** React, TypeScript
- **Build Tool:** Vite
- **Backend / Database:** Supabase Auth 및 PostgreSQL
- **Data Access:** Repository Layer를 통한 데이터 접근 로직 분리
- **Data Validation:** Type Guard를 통한 외부 데이터 구조 확인
- **Deployment:** Vercel
- **Demo Mode:** localStorage를 활용한 로컬 데이터 사용 경로

## 5. 데이터 및 보안 설계

Supabase를 사용하는 경우 사용자 인증과 데이터 저장을 Supabase에서
처리하도록 구성했습니다. 데이터 접근은 Repository Layer를 거치도록
분리했습니다.

데이터베이스 스키마와 정책은 `supabase/schema.sql`에서 확인할 수
있습니다. 사용자별 데이터 접근은 Supabase Row Level Security(RLS) 정책을
기준으로 제한하도록 설계했습니다.

운영 환경에서는 Supabase 대시보드에 적용된 정책과 테이블 구성이 SQL
파일과 일치하는지 확인해야 합니다.

## 6. 테스트 및 검증

| 검증 항목 | 결과 |
| --- | --- |
| 프로덕션 빌드 | 통과 |
| Type Guard 테스트 | 3개 테스트 통과 |
| 브라우저 QA | 21개 항목 확인 |
| 격리된 PostgreSQL 검증 | 4개 항목 확인 |
| Vercel 배포 URL 응답 | HTTP 200 확인 |

### 검증 범위 및 참고 사항

- 브라우저 QA의 계정 전환에는 테스트용 인증 응답을 사용해 확인한 항목이 포함되어 있습니다.
- 실제 운영 데이터베이스에서 서로 다른 두 계정의 데이터 접근이 분리되는지 별도 검증이 필요합니다.
- HTTP 200 응답은 배포 페이지가 응답한다는 의미이며, 모든 기능의 정상 동작을 보장하지는 않습니다.
- 실제 이메일 발송 및 운영 환경의 인증 흐름은 별도 테스트가 필요합니다.

## 7. 기술 적용 및 문제 해결 사례

### 사례 1. 생성·수정 데이터 타입 분리

- **문제:** 프롬프트 등록과 수정에 필요한 필드가 달라 하나의 타입으로 처리하면 불필요한 필드 전달이나 필드 누락을 구분하기 어려웠습니다.
- **적용:** `Omit`, `Pick`, `Partial` 등의 Utility Types를 활용해 생성 데이터와 수정 데이터를 구분했습니다.
- **효과:** 작업 목적에 맞는 데이터 구조를 명확히 표현하고 수정 가능한 필드를 제한할 수 있었습니다.

### 사례 2. 비동기 상태에 따른 타입 분기

- **문제:** 버전 이력처럼 비동기로 불러오는 데이터는 로딩·성공·실패 상태에 따라 사용할 수 있는 데이터가 달라집니다.
- **적용:** 상태값을 기준으로 구분되는 Union Type을 적용했습니다.
- **효과:** 상태별 처리 로직을 명확히 구분하고 잘못된 상태에서 데이터에 접근하는 상황을 줄였습니다.

### 사례 3. 외부 데이터 검증

- **문제:** Supabase나 localStorage에서 읽어온 값은 타입 선언만으로 실제 데이터 구조를 보장할 수 없습니다.
- **적용:** Custom Type Guard를 구현해 프롬프트 및 버전 데이터의 구조를 확인한 후 사용하도록 했습니다.
- **효과:** 예상하지 못한 데이터 형식이 애플리케이션 내부에서 사용되는 위험을 줄였습니다.

### 사례 4. React 컴포넌트 및 상태 관리

- **문제:** 입력·수정·저장 기능을 한 화면에서 처리하면 UI와 데이터 처리 로직이 복잡해질 수 있습니다.
- **적용:** 입력 및 편집 기능을 컴포넌트로 분리하고, 인증 상태와 저장 상태에 따라 화면이 갱신되도록 구성했습니다.
- **효과:** 기능별 책임을 구분하고 이후 기능을 추가하거나 수정하기 쉬운 구조를 마련했습니다.

## 8. 개발 환경 및 실행 방법

### 사전 요구 사항

- Node.js 및 npm
- Git
- Supabase 프로젝트(실제 Supabase 연동 시)

### 설치 및 실행

```bash
git clone <YOUR_REPOSITORY_URL>
cd <PROJECT_DIRECTORY>
npm install
npm run dev
```

### 환경 변수

프로젝트 루트에 `.env` 파일을 생성하고 Supabase 연동에 필요한 값을
설정합니다.

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

환경 변수 이름은 실제 프로젝트 코드에서 참조하는 이름과 일치해야 합니다.
`.env` 파일 및 비밀 키가 포함된 파일은 Git 저장소에 커밋하지 않습니다.

## 9. Supabase 설정

1. Supabase에서 프로젝트를 생성합니다.
2. SQL Editor에서 `supabase/schema.sql` 내용을 실행합니다.
3. 프로젝트 URL과 공개용 anon key를 확인합니다.
4. 로컬 `.env` 또는 Vercel 환경 변수에 값을 등록합니다.
5. 회원가입, 로그인 및 데이터 저장 기능을 확인합니다.

운영 환경에서는 RLS 정책이 활성화되어 있는지, 각 사용자가 본인
데이터에만 접근할 수 있는지 별도로 검증해야 합니다.

## 10. Vercel 배포

1. 프로젝트를 GitHub 저장소에 Push합니다.
2. Vercel에서 GitHub 저장소를 Import합니다.
3. 빌드 설정을 확인합니다.
    - Framework Preset: Vite
    - Build Command: `npm run build`
    - Output Directory: `dist`
4. Supabase 환경 변수를 Vercel 프로젝트 설정에 등록합니다.
5. Deploy 후 배포 URL에서 주요 기능을 확인합니다.

현재 배포 주소: https://prompt-vault-beta-five.vercel.app/

## 11. 개선 예정 사항

- 실제 운영 환경에서 회원가입·로그인·로그아웃 흐름 추가 검증
- 서로 다른 사용자 계정 간 데이터 접근 분리 테스트
- 모바일 화면 사용성 개선
- 프롬프트 내보내기 및 가져오기 기능 검토
- 테스트 케이스 확대 및 자동화

## 12. 주요 소스 코드

| 경로 | 역할 |
| --- | --- |
| `src/App.tsx` | 애플리케이션 진입 화면 및 주요 상태 관리 |
| `src/types/prompt.ts` | 프롬프트 관련 타입 정의 |
| `src/lib/repository.ts` | 데이터 조회 및 저장 로직 |
| `src/types/prompt.test.ts` | 타입 가드 관련 테스트 |
| `src/components/PromptEditor.tsx` | 프롬프트 입력 및 수정 UI |
| `src/components/PromptDetail.tsx` | 프롬프트 상세 및 관련 정보 UI |
| `supabase/schema.sql` | Supabase 데이터베이스 스키마 및 정책 |

------------------------------------------------------------------------

> 본 프로젝트는 React 및 TypeScript 역량 개선을 위한 개인 학습
> 프로젝트로 시작했으며, 학습한 내용을 실제 동작하는 웹 서비스에
> 적용하는 것을 목표로 개발했습니다.
