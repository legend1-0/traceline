---
name: audit-readiness
description: Check whether a Jira project is audit ready by tracing every Confluence requirement to its work items, code, verification tests and release, then prioritise and track the gaps.
---

# Audit Readiness Skill

Use this workflow whenever someone asks if work is audit ready, compliant, verified or "traceable",
or prepares for an ISO 13485, IEC 62304, ISO 26262, FDA or SOX audit.

1. **Get the facts first**
   - For a project: call `find-trace-gaps` with the Jira `projectKey`. Call `get-trace-matrix` when the full matrix is needed.
   - For one work item: call `trace-work-item` with its `issueKey`.
   - Never guess requirement IDs, keys, test results or links. Only use what the tools return.
2. **Give the verdict up front**
   - Start with: audit ready yes/no, coverage %, number of critical and high gaps.
3. **Prioritise gaps**
   - Critical first: unimplemented requirements, missing or failed tests, work released with gaps.
   - Then high: requirements changed after verification (re-test needed), done work without code, tests never run.
   - Then medium: unapproved requirements, finished work not traced to a requirement.
   - For each gap say exactly what evidence would close it.
4. **Act only with consent**
   - Offer `create-gap-task` for each gap the user wants tracked, and `publish-audit-report` to create the Confluence evidence page.
   - Confirm before calling either write action.
5. **If TraceLine is not configured**, tell the user to open the TraceLine page in the Jira project sidebar and set the Confluence requirements space.
