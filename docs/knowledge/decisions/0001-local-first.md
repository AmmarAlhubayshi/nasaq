---
title: Local first and trusted components
tags: [nasaq, decision]
---
# Local-first trusted components

Status: accepted for v0.1.

The user approved a local Arabic React/TypeScript/Python application, then requested JS/C/C++. Use fixed JSON stdin/stdout boundaries to keep contracts explicit. No arbitrary source execution, package installation from the UI, or cloud credentials.

Reason: implement a working vertical slice without implying a general-purpose secure execution service. Future third-party adapters require OS isolation and a permission model before enabling untrusted code.
