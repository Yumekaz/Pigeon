# PIGEON foundation and source provenance

PIGEON's desktop source is based on the [Odysseus development revision
22f937c529b05c396419ee949dc73a95346ea047](https://github.com/odysseus-dev/odysseus/commit/22f937c529b05c396419ee949dc73a95346ea047).
The [PIGEON public parent](https://github.com/Yumekaz/Pigeon/commit/1496440f07344db4a534260dc26660f6ab3f3bf9)
remains in the Git history. The integration uses a source snapshot and has one
parent. The external upstream revision documents source provenance.

| Development checkpoint | Commit |
|---|---|
| Pinned Odysseus development revision | 22f937c529b05c396419ee949dc73a95346ea047 |
| Phase 0B PIGEON foundation and Windows repairs | 9714722ce19a338b4621402147ec46673ab9a4ce |
| Phase 0C core stabilization | b92a10fe9f4c3e0022d38de7814f06731816a674 |
| Phase 1B approval, composer, readability, and Research | c558783d27c126394d30f585b7d5623822c7d87a |
| Phase 1F tested desktop source | a4edea32814b9292410374eee7cbcad04dd2ee61 |

The reference tree is 96fec1153d5721c0f7f422393a3aabd3a2b93411. The full
upstream-connected development history is backed up separately. The Expo
companion and controlled-browser qualification archive have separate histories.

Odysseus and its contributors provide the underlying application. PIGEON's
original branding and targeted behavioral patches come from the earlier PIGEON
repository. See [ACKNOWLEDGMENTS.md](../ACKNOWLEDGMENTS.md),
[LICENSE](../LICENSE), [third-party provenance](../THIRD_PARTY_PROVENANCE.json),
and [bundled notices](../licenses/). Existing copyright notices and
compatibility identifiers in APIs, settings, and file formats are retained.

## Publication differences from the tested tree

- This provenance record and the concise Windows setup guide describe the
  reconciled checkout.
- Pigeon.spec keeps the tested packaging configuration under PIGEON's public
  spec name. pigeon.service retains a PIGEON-named Linux unit for manual
  installation and binds to loopback by default.
- GitHub Pages and container publishing use manual workflow dispatch. Ordinary
  source pushes still run validation workflows.
- The Runs stylesheet shares the application cache version, with a new
  service-worker cache generation.
- The compatibility pass retains original PIGEON behavior for calendar
  categories, manual task priority, saved editor document discovery, indexed
  retrieval guidance, GPT-6 compatible proxy transport, concise Research,
  and terminal loopback budget errors. The surrounding application and
  Phase 0/1 implementation use the qualified reference.
- Original model-recovery and compatible legacy regression tests are carried
  forward. Saved editor reads and persistence also have behavioral tests
  against the current completion contract and the owner-scoped Library.
- Runtime data, credentials, private qualification records, the full-history
  backup, and the separate Expo checkout are stored outside the source tree.

## Scope

The Runs workspace is a deterministic fixture surface. Durable execution,
production approvals and readback, and the full Remote protocol are subsequent
work. The Phase 0 Luna guard is an opt-in test gateway that requires a reconciled
ledger and an approved budget before live testing.

The Windows journal lock covers independent readers and writers. Directory
fsync still depends on POSIX semantics. Cookbook's Windows adapter inventory
does not provide live GPU metrics. Migration qualification uses disposable
data copies. For Windows setup, see [the setup guide](FRIEND_WINDOWS_SETUP.md).
