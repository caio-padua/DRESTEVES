- Anatomy comes from BodyParts3D (CC BY-SA 2.1 JP, credit shown on the page): dental-core.glb (maxilla, mandible, gingiva, 32 teeth) and per-tooth layered GLBs as Lovable assets; tooth frames in src/lib/tooth-frames.json. Why: real bone and tooth shapes instead of drawn ones.
- Jaws open around a hinge on the occlusal plane behind the molars; the viewer poses each tooth crown up, buccal facing the camera.
- Use the Paxter skin (.pax-* navy/gold, square 6px corners, saliente/côncavo, controls never move or relabel) from the Manager's skill-layout-paxter. Why: PaxMed internal tools share the Manager look.
- Findings stay in memory until PaxMed provides a chart endpoint.
- Arch panel: focus frame + arrows (up/down mouth, left/right 15° yaw), right-drag rotates the model on both axes; "Giro livre" adds left-drag orbit with inertia. Landmarks are computed from mesh extremes in ArchScene. Why: owner-specified handling.

- ScannedArch loads paired original STL files from the authorized exam workspace; both share a bounding-box transform and original alignment. Do not invent roots, individual tooth segmentation or bone from surface scans. Why: scans must remain faithful.
- Basic anatomy and patient scans share keyboard/right-drag movement, free orbit and view presets; adapt camera distance to viewport aspect. Why: the complete arch must remain visible on phones.
- ScanStructures owns nested patient-scan controls; FDI choices open a separately labeled anatomical reference, never a segmented patient tooth. Surface colors apply to the whole STL until clinician-reviewed regions exist. Why: scan planning must not misrepresent internal anatomy or segmentation.
- ToothMarking (/clinica/marcacao) paints per-triangle labels (gingiva, FDI) on the original STL via src/lib/scan-marking.ts; marks stay in the tab and export as JSON indices, never altering the file. Why: clinician-reviewed regions precede any per-tooth AI or coloring.
