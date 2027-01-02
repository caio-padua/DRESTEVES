<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

The `lint` script runs ESLint, then Oxlint with the strict rule set in
`tools/oxlint/strict.ts`, which `oxlint.config.ts` loads. Run it after
changing code and fix each finding in the code: do not disable a rule, add an
ignore, or add a cast to make it pass. The set is stricter than a usual React
setup: no `as` casts, `any` or `console`; named imports, not `import * as`;
return types on exports; braces on every `if`; explicit conditions
(`value !== null`, not `value`). Some rules read types, so fix type errors
first. `oxlint.config.ts` turns off the rules the starter files and
`src/components/ui/` break as shipped: add nothing to those lists. Oxlint
skips the files Lovable Cloud and Lovable Auth generate under
`src/integrations/`. Both tools skip the Lovable Emails files
(`src/routes/lovable/email/`, `src/routes/email/unsubscribe.ts`,
`src/lib/email-templates/`), companion apps (`expo/`, `mobile/`, `desktop/`),
`.lovable/` and agent tooling folders. The script reports ESLint errors only;
formatting is a warning, which `bunx eslint .` shows and `bunx eslint --fix .`
applies. Oxlint runs only after ESLint passes. When Lovable reports a `lint`
build error, that is this script failing after your last edit. The rules
belong to this project, so change one only when the user asks for a different
standard. Only Oxlint loads `tools/oxlint/`, `@cloudflare/oxlint-config`,
`@oxlint/plugins` and `oxlint-tsgolint`, so keep them even when a tool reports
them unused.

- Login and permanent clinical integration belong to external PaxMed; a user-approved temporary Cloud exam workspace is the only storage exception. Why: private scan testing must not replace the PaxMed engine.
- Scroll reveal animations use src/components/Reveal.tsx (IntersectionObserver). Why: one consistent sliding effect.
- Keep clinic contact and direction URLs in one shared module; contact buttons and map must use the same destination.
- Equipment previews use accessible buttons with hover, focus and persistent tap selection; all visitors can inspect the same imagery.
- Raised controls and equipment tiles share semantic floating-bevel tokens in the global stylesheet; every raised control also shares one height and typography constant in src/lib/control.ts, and preserve reduced-motion overrides. Why: consistent discreet depth without changing interaction behavior.
- Embed Google Maps only on credential-free app origins; local and credential-bearing previews retain a directions link to protect preview credentials.
- Social channels (WhatsApp, Telegram, Instagram) live in src/components/SocialLinks.tsx with simple-icons glyphs and URLs from src/lib/clinic-contact.ts. Why: one source for every contact button.
- Home sections use HomeLayers with height-aware sticky offsets over a fixed photographic backdrop; retain normal scroll for tall panels. Why: panels overlap without hiding their lower content.
- VeneerTechnique reads the confirmed material catalog from a plain data module and presents colors as approximate screen references. Why: availability stays testable and shade selection remains clinical.
- Tooth previews map the original front/back imagery onto a client-only closed Three.js tooth including its root, with opaque enamel and reduced-motion support; synthetic before/after comparisons share a gender toggle with independent shade and six-defect selection. Why: preserve photographic details, side thickness and clear illustrative labeling.
- Evaluation uses three retained form stages and individually named multipart media fields (up to three photos per angle as <field>_1.._3, mirrored into hidden named inputs; one video); document the contract in docs/paxmed-evaluation.md. Why: the external backend can bind each angle without inferring it from filenames.
- Evaluation location selectors use bundled IBGE state/municipality IDs, clearing the city on state change. Why: complete dependent choices without sending patient data to a third-party API.
- Evaluation media previews remain in browser memory, with revocable object URLs and no uploads until PaxMed is connected. Why: sensitive patient media must not reach an unconfigured destination.
- Evaluation media fields show labeled synthetic angle examples until a patient selects a file; examples never populate file inputs. Why: guide framing without confusing illustrative media with patient attachments.
- Access uses separate portrait and landscape scene assets with a complete gold-framed login panel; keep the mobile scene above the form. Why: preserve the chair and sunset without compromising form readability on phones.
- SEO metadata is owned by leaf routes; sitemap URLs derive from required staticData decisions and the router, and schema uses shared confirmed contact data. Why: prevent duplicate canonicals, private-page discovery and invented business claims.
- Preserve SSR for public content and supply a no-JavaScript reveal fallback rather than claiming prerendering. Why: search crawlers must receive readable content without changing interactive presentation.
- Footer credit links to PAXMED and PAXMKT come from src/lib/site-credit.ts and render through src/components/SiteCredit.tsx. Why: one source for both destinations and their accessible labels.
- Footer lighting reuses PAXMED's glow (PaxmedRasterGlow, PaxmedSymbolGlow) with unchanged keyframes; brands differ only by delay variables on one cycle; aura masked to the metal. Why: preserve the source effect.
- The smile simulator sends one patient photo to the Lovable AI Gateway image edit via a server function in src/lib/smile-simulation.functions.ts, returns the image inline and stores nothing. Why: owner approved AI preview without a backend; evaluation uploads still wait for PaxMed.

- SmileSimulator owns controls and preview, upload beside shades.
- GumSimulator: 2 edits, no mm, chained veneers, per-edit price.
- Probe plans: dentist-entered, in-memory, 3 mm to bone. Why: reliable mm.
- Odontogram: rules in src/lib/odontogram.ts; see src/components/odontogram/AGENTS.md.
- Clinical workspace context keys reset UI plans, not authorization; PaxMed owns identity.
- ScanStructures groups patient-scan appearance, anatomical references and clinician-entered plans; actual scan-tooth editing requires reviewed boundaries. Why: atlas teeth must never be presented as segmented patient anatomy.

- Veneer pricing rules live in src/lib/veneer-pricing.ts (tested, cents); prices and discounts are edited only at /clinica/configuracao via src/lib/pricing-config.ts (localStorage until PaxMed); the evaluation reads them and accepts ?cor, arcada, dentes, material presets. Why: one config source.
- Partial veneer previews are AI image edits of whole FDI teeth (src/lib/partial-veneer*.ts), cached per shade+teeth in the session; never clip or split images. Why: a veneer covers a whole tooth.
- Paid image previews avoid the word IA on screen: 'Recursos simples' (medium quality) / 'Recursos adicionais' (high); payer Paciente or Clínica (PIX or Crédito da mensalidade), recipient PaxMed Odonto; real charging waits for PaxMed.

- Temporary exams use private Storage and RLS-locked tables through server-verified expiring capability hashes; tokens arrive in URL fragments, remain tab-scoped and are never shipped in source. Why: patient scans must not become public assets.
- Exam categories and file rules live in exam-catalog.ts with tests; ambiguous modalities require clinician confirmation. Why: extension is not diagnosis.
- docs/DOCUMENTO-MESTRE.md is the Replit entry point; update its status and history on every user request. Why: Replit pulls instructions from the repository instead of PDFs.

- Tomography lazy-loads its DICOM parser on import, reads native single-frame CT in memory, validates series/physical grids, and renders measured intensities without atlas substitution; local GLB comparison is visual only. Why: patient acquisition must not be confused with premium anatomy.

- AI views keep cameras; tissue-projection.ts maps them onto the 3D; credits: exam_credit_ledger. Why: pay-per-scan.
- Quotes: prices in treatment-catalog.ts (cents, pricing-config `catalog`), plan sync in treatment-quote.ts, PDF in quote-pdf.ts. Why: one price source for the 3D plan.
- fit-planning.tsx holds request-local React planning state across navigation, never authorization or permanent clinic storage; generation and review cache keys include the full plan. Why: changed targets cannot inherit old geometry or approvals.
- Every screen with teeth shows the open private exam's scanned arch; the model arch appears only without an open exam (or without scans), under the warning "Sem exame aberto: arcada de modelo. Abra o exame para planejar na arcada real.". Checks and inspections count only on the exam arch. Why: the owner rejects anything tested on a model tooth.
- Exam-arch shade comes only from the AI painting saved in the exam (reused without charge); an unpainted exam keeps the scan colour and shows "Este exame ainda não foi colorido por IA." with the paid button. Why: the owner decided colouring is done by AI.
- One arch: screens with teeth embed odontogram/SharedArch, never their own; the engine owns separation and fill, and the saved painting reaches it only as reviewed tissue marks through the compiler, never as a cut of its own. Why: engine alone cut mid-crown; a painting-cut scan lost the fill.
- Each exam-arch reconstruction stores a dated `pax-reconstrucao/1` record in private exam storage (reconstruction-log.ts, from ScannedArch), listed at /clinica/vistorias; bump ENGINE_STAMP when separation or fill changes. Why: compare by date.
- cervical-vote.ts proposes the reference where two sources agree within the delivery limit; a package leaves only for a tooth whose cervical check is in the confirmed case map, and a test check is never recorded in the exam. Why: the engine alone cut mid-crown and no package could leave.
- Case map: decisions show on the numbered pad beside the shared arch; startFromExam suggests absences once per exam as ESTIMADO, pending dentist confirmation. Why: the plan starts from the real mouth without auto-diagnosis.

- Lens proposals: see src/components/lens-proposal/AGENTS.md. Why: keep estimated design separate.
- Clinical routes sit under the /clinica layout and its one sliding bar (src/lib/clinic-screens.ts); the profile switch only filters. Why: no scattered screens.
