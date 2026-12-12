---
title: Local project and source lock — phase 13
tags: [nasaq, project, integrity]
---
# Local deterministic projects

`nasaq.json` format `nasaq-project/1` lists entry, up to 32 `.nasq` files, a supported source language version and up to 16 exact bundled component revisions. Unknown fields, duplicate/case-colliding paths and unknown components are rejected. This is distinct from factory AppSpec. Files remain independent flows; cross-file composition is not implemented here.

`project-lock <directory>` exclusively creates `nasaq.lock.json` and refuses to overwrite it. `project-check <directory>` recomputes the plan and rejects a changed lock, source or manifest. It does not renew the lock, download dependencies, run scripts or execute the project. Sources must satisfy syntax/version/semantic checks and import only explicitly selected components. Unversioned imports resolve through the built-in exact default, but manifest/lock record explicit versions.

Fingerprints cover valid UTF-8 source, component source/metadata and input/output schema definitions. Invalid UTF-8 is rejected. The lock is an integrity check, not signed provenance or native binary attestation. Ordinary `run <file>` remains a separate path and does not enforce the project lock. A lock check is neither a sandbox nor execution verification.

Portable relative paths only: traversal, Windows ADS/device names, trailing-dot segments, symlinks and junctions are rejected; resolved files stay beneath the selected real root. Manifest is limited to 32 KB, lock to 64 KB and each file to 128 KB, with tighter language limits still applied. Canonical comparison has a depth limit. This assumes the directory is not concurrently modified by a hostile local process; it is not race-proof filesystem isolation.

Tests prove deterministic resolution, modified-source/component-hash rejection, exclusive creation, portable path rejection, unknown manifest keys, unselected imports and an actual Windows junction outside the root. The [community reference](../../examples/projects/community-continuity/README.md) has a checked-in lock and a real Python run returning 4 total / 2 complete / 2 remaining tasks.

[[continuity-mission]] · [[architecture]] · [[operations]]
