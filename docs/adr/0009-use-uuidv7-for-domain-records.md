---
status: accepted
---

# Use UUIDv7 for domain records

Use UUIDv7 for Actions, Projects, Contexts, and Review prompts in the database and at the API boundary, and accept client-generated IDs for new records.
During the one-time import, assign each legacy record a UUIDv7 and rewrite its references together so the hosted app has one ID format.
Keep the exported creation dates in their own fields, since the import-assigned IDs describe when the IDs were generated.

Decided in [What is the data model?](https://github.com/jnsklck/task-management-system/issues/13).
