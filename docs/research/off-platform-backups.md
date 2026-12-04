# Off-platform backup storage for ProductivityPad

Research for [Where can the daily off-platform backup copy live: Cloudflare R2, AWS or others?](https://github.com/jnsklck/task-management-system/issues/20), checked 4 December 2026.

[Managed hosting or self-hosting on the home server?](https://github.com/jnsklck/task-management-system/issues/9#issuecomment-7394180773) puts the app on Railway Hobby in Amsterdam at about $5 to $6 per month and calls for a daily copy at an independent provider with a tested restore.
At today's size, Cloudflare R2 and Backblaze B2 fit their recurring free allowances, and Amazon S3 in Frankfurt costs about one to two cents per month before credits.
The main tradeoffs are which credential can change a previous copy, how the Owner gets that copy back, and how much setup the Owner wants to learn.

## Monthly cost

The estimate assumes a 30-day billing month, one complete 5 to 10 MiB object uploaded per day today, and 90 such objects in storage once the retention window fills.
The table includes 30 single-request uploads and excludes additional object versions, job compute and bulk downloads.
Dollar estimates are before tax, and the Hetzner price includes German VAT.
Litestream's continuous replication and restic's deduplication can change both storage and request volume.

| Daily artifact | Retained after 90 days (decimal GB) | R2 Standard | S3 Standard (Frankfurt) | Backblaze B2 | Hetzner Object Storage (Germany) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5 to 10 MiB | 0.47 to 0.94 GB | $0 | $0.011 to $0.022 | $0 | €7.72 |
| 100 MiB | 9.44 GB | $0 | $0.22 | $0 | €7.72 |
| 250 MiB | 23.59 GB | $0.21 | $0.54 | $0.09 | €7.72 |
| 1 GiB | 96.64 GB | $1.31 | $2.21 | $0.60 | €7.72 |

- **R2 Standard** includes 10 GB-month, 1 million Class A requests and 10 million Class B requests every month, with free internet egress.
  Overages are $0.015 per GB-month, $4.50 per million Class A and $0.36 per million Class B requests, rounded up to each billing unit. [R2 pricing and rounding](https://developers.cloudflare.com/r2/pricing/#r2-pricing)
- **S3 Standard in Frankfurt** charges $0.0245 per AWS GB-month, $0.0054 per 1,000 PUT/COPY/POST/LIST requests, and $0.0043 per 10,000 GET requests.
  AWS measures storage in binary GB (GiB), and its ongoing 100 GB per month of free internet egress is shared across eligible AWS services and regions. [Frankfurt regional rate file, EUC1-TimedStorage-ByteHrs and EUC1-Requests-Tier1/2](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/eu-central-1/index.json), [S3 storage units](https://aws.amazon.com/s3/pricing/#:~:text=Amazon%20S3%20storage%20usage%20is%20calculated%20in%20binary%20gigabytes), [free internet egress](https://aws.amazon.com/s3/pricing/#:~:text=Data%20transferred%20out%20to%20the%20internet%20for%20the%20first%20100GB%20per%20month)
- **Backblaze B2** includes the first 10 GB with pay-as-you-go storage at $6.95 per TB per 30 days, estimated here as $0.00695 per decimal GB.
  B2 lists standard upload, read and list requests as free for pay-as-you-go users, with downloads above three times monthly average storage priced at $0.01 per GB. [B2 pricing and included usage](https://www.backblaze.com/cloud-storage/pricing#:~:text=First%2010GB%20storage%20is%20always%20free), [B2 storage billing](https://www.backblaze.com/cloud-storage/pricing#:~:text=How%20is%20B2%20Cloud%20Storage%20billed%3F)
- **Hetzner Object Storage** has a continuous-use base price of €7.72 per month including 19% German VAT (€6.49 before VAT), with 1 TB of storage and 1 TB of outbound transfer included at full-month use.
  S3 requests are free and the base price applies even to an empty active bucket. [German product pricing](https://www.hetzner.com/de/storage/object-storage/#:~:text=Wie%20ist%20die%20Preisstruktur%20f%C3%BCr%20Object%20Storage%3F), [billing rules](https://docs.hetzner.com/storage/object-storage/overview/#pricing)

The daily upload itself accounts for about $0.007 to $0.015 per month in Railway outbound usage at today's sizes, offset by any unused part of the Hobby plan's $5 resource allowance. [Railway rates and included usage](https://docs.railway.com/pricing/plans#resource-usage-pricing)

## Location, signup and protection against the Railway writer

### Cloudflare R2

- Select the `eu` jurisdiction before creating the bucket and use the EU S3 endpoint.
  A Western Europe location hint alone gives weaker placement assurances, and the EU jurisdiction setting does not select a specific city.
  Cloudflare, Inc. supplies the self-serve data-processing terms. [R2 jurisdictions](https://developers.cloudflare.com/r2/reference/data-location/#jurisdictional-restrictions), [Cloudflare data processing addendum](https://www.cloudflare.com/cloudflare-customer-dpa/)
- Activate R2 through the Cloudflare dashboard checkout, with a billing profile and a supported payment method such as card or PayPal.
  The Standard allowances recur monthly. [R2 signup](https://developers.cloudflare.com/r2/get-started/#before-you-begin), [Cloudflare payment methods](https://developers.cloudflare.com/billing/get-started/create-billing-profile/#add-a-primary-payment-method)
- Give Railway a bucket-scoped Object Read & Write token and have the Owner set a bucket lock rule for the daily-copy prefix.
  The token can read the objects, while the lock rejects overwrites and deletions of matching objects during retention, including lifecycle deletion.
  The Owner can change or remove the rule through the control plane, so the lock protects against the bucket-scoped writer and depends on control-plane credentials staying outside Railway.
  R2 uses its own bucket rules and marks AWS Object Lock and S3 versioning operations as unsupported. [R2 token permissions](https://developers.cloudflare.com/r2/api/tokens/#permissions), [R2 bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/#notes), [S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/#bucket-level-operations)
- A separate issuer can keep the parent credential outside Railway and issue per-object presigned PUT URLs or short-lived credentials restricted to `PutObject` and an exact key, using local signing for the operation restriction.
  Keeping issuance outside Railway introduces another component. [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [R2 temporary credential actions](https://developers.cloudflare.com/r2/api/s3/temporary-credentials/#actions)

### Amazon S3

- An S3 Standard general-purpose bucket in Frankfurt (`eu-central-1`) gives a specific EU region outside Amsterdam.
  AWS keeps the objects in the selected region unless explicitly transferred, and assigns the AWS contracting entity from the account's billing and contact details. [S3 region placement](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingBucket.html), [AWS seller of record](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/finding-the-seller-of-record.html)
- The advanced path gives the Owner explicit region choice and granular IAM.
  Advanced signup requires a valid payment method and a reachable phone number, and activating advanced features from the new setup requires a Paid plan.
  Most eligible first-time customers can try the newer preconfigured Free plan without a card, subject to verification, but the newer signup defaults have limited region selection and permissions.
  New customers get $100 in credits and can earn up to $100 more, while recurring S3 Standard storage and request charges follow pay-as-you-go rates after credits.
  The Free plan suspends access after six months or credit exhaustion, whichever comes first, and AWS says it deletes the account and its contents after 90 more days without an upgrade.
  AWS publishes differing credit-expiry windows of six and 12 months across its FAQ and S3 pricing page, so check the expiry shown for the actual account and budget for the steady-state price above. [AWS signup and advanced activation](https://aws.amazon.com/resources/create-account/#:~:text=You%20must%20be%20on%20the%20Paid%20plan), [AWS signup comparison](https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html), [advanced signup requirements](https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html), [AWS Free Tier FAQ](https://aws.amazon.com/free/free-tier-faqs/), [S3 credit terms](https://aws.amazon.com/s3/pricing/#:~:text=As%20of%20July%2015%2C%202025)
- An IAM writer can be allowed only `s3:PutObject` under the backup prefix, with a bucket policy requiring `If-None-Match: *` so a repeat upload to an existing current key is rejected.
  Keep both delete operations and bucket, IAM and retention administration outside Railway.
  S3 Object Lock adds version-level retention with Governance mode allowing a specially authorized bypass and Compliance mode blocking deletion or shortening even for the account root during retention.
  AWS identifies deletion of the entire account as an exception to Compliance protection.
  Object Lock permits new versions or delete markers, and S3's write precondition applies only to the current version.
  Use both the conditional write and delete restrictions to preserve the current key.
  Uploads with Object Lock retention require a checksum header, and versioned lifecycle expiry needs rules for noncurrent versions as well as current keys. [Conditional write enforcement](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes-enforce.html), [conditional write behavior](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html), [Object Lock modes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html#:~:text=In%20compliance%20mode), [checksums, lifecycle and delete markers](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock-managing.html)
- AWS involves the most setup and gives the Owner practice with S3 policy conditions, least-privilege IAM, object versions, billing and account security.
  Give the backup job its own restricted identity, keep the Owner's MFA-protected administration separate, and use temporary workload credentials if the added identity setup is worthwhile. [AWS IAM best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)

### Backblaze B2

- Choose EU Central at signup to store data in Amsterdam, on a separate provider in the same metro as Railway.
  Region selection applies to the whole account, so moving to another B2 region requires another account.
  Backblaze is US-headquartered and advertises signup without a credit card, with card or invoice listed for paid usage. [Data regions](https://www.backblaze.com/docs/cloud-storage-data-regions#data-centers-and-data-regions), [Backblaze EU privacy notice](https://www.backblaze.com/company/policy/gdpr), [B2 S3 signup](https://www.backblaze.com/sign-up/s3), [payment methods](https://www.backblaze.com/cloud-storage/pricing#:~:text=Credit%20card%20or%20invoice)
- An app key scoped to a bucket and prefix can upload with `writeFiles`, while permanent version deletion needs `deleteFiles`.
  The same `writeFiles` capability allows a delete by name that hides the current file, and another upload under the same name creates a new current version.
  The prior bytes remain recoverable by version ID, so a restore that only fetches the latest version by name can miss valid copies. [Application key capabilities](https://www.backblaze.com/docs/cloud-storage-map-iam-policies-and-s3-acls-to-backblaze-b2-access-controls#map-iam-and-acl-patterns-to-application-key-settings), [B2 file versions](https://www.backblaze.com/docs/cloud-storage-file-versions)
- Set default Object Lock retention before the first upload and keep `writeBucketRetentions`, `writeFileRetentions`, `bypassGovernance` and permanent delete privileges with the Owner.
  Governance mode permits a privileged override and Compliance mode protects the retained version until expiry.
  Lifecycle can hide files and remove unlocked versions, so check expiry against the intended protection window and test downloading an older version.
  AWS-style IAM and STS are available through the enterprise console, outside the standard self-serve app-key setup. [Object Lock](https://www.backblaze.com/docs/cloud-storage-object-lock), [retention permissions](https://www.backblaze.com/docs/cloud-storage-enable-object-lock-with-the-native-api#enable-object-lock-on-file-upload), [lifecycle and Object Lock](https://www.backblaze.com/docs/cloud-storage-lifecycle-rules#object-lock-and-lifecycle-rules), [IAM availability](https://www.backblaze.com/apidocs/introduction-to-the-iam-sts-api)

### Hetzner Object Storage

- Hetzner Online GmbH is a German provider with bucket locations in Falkenstein, Nuremberg and Helsinki, each in a single data center.
  Signup needs verified email, contact details and a billing address, and Hetzner can request further verification.
  Payment options depend on the account country and include card, SEPA direct debit for EUR accounts, bank transfer and PayPal. [Hetzner legal notice](https://www.hetzner.com/legal/legal-notice/), [storage locations](https://docs.hetzner.com/storage/object-storage/faq/general/#what-location-is-data-stored-in), [signup](https://docs.hetzner.com/general/billing-and-account-management/account-getting-started/#requirements), [accepted payments](https://docs.hetzner.com/general/billing-and-account-management/billing-at-hetzner/payment-overview/#accepted-payment-methods)
- Enable Object Lock when creating the bucket, then grant a key from a separate Hetzner project only the upload action through a bucket policy.
  Lock protects the retained version, while another upload can create a newer one because conditional PUT is unsupported on versioned Hetzner buckets.
  Use a version-aware restore, and note Hetzner explicitly ties retention to an active contract. [Per-key bucket policy](https://docs.hetzner.com/storage/object-storage/faq/s3-credentials/#how-do-i-restrict-access-per-key), [Object Lock behavior](https://docs.hetzner.com/storage/object-storage/faq/buckets-objects/#how-do-i-enable-object-locking), [supported actions](https://docs.hetzner.com/storage/object-storage/supported-actions/), [account termination](https://docs.hetzner.com/storage/object-storage/faq/buckets-objects/#what-happens-to-my-data-with-object-lock-compliance-mode-upon-account-termination)

## Backup tools and migration

[Which tech stack: runtime, backend framework, database, frontend framework?](https://github.com/jnsklck/task-management-system/issues/12) determines which database produces the backup.

- **SQLite with Litestream.** Litestream supports AWS S3 and documents endpoint settings for R2, B2 and Hetzner Object Storage.
  Its normal retention removes old objects, while recent versions can disable remote deletions so the writer need not have delete permission.
  A replica still needs a complete restore chain, and an age-only lifecycle can remove the last usable baseline after an idle period.
  Modern Litestream replicas rely on the storage provider for encryption at rest unless encryption is handled separately.
  For independent daily objects, SQLite's Online Backup API or `VACUUM INTO` can produce a consistent standalone database file. [Litestream S3 compatibility](https://litestream.io/guides/s3-compatible/#provider-compatibility-matrix), [Litestream retention](https://litestream.io/reference/config/#retention), [Litestream encryption changes](https://litestream.io/docs/migration/#age-encryption-migration), [SQLite backup methods](https://www.sqlite.org/backup.html)
- **Postgres with restic.** `pg_dump` can create a consistent archive for `pg_restore`, and restic can write an encrypted repository over S3 on these providers.
  Restic recommends using B2's S3 endpoint, and Hetzner supplies its own restic instructions.
  An ordinary restic repository uses temporary locks and removes data with `forget` and `prune`.
  Blanket object locking can interfere with lock-file cleanup or pruning, while blind expiry can delete packs that newer snapshots still need.
  Restic's append-only REST server preserves backup data while permitting lock cleanup, with a separate trusted maintenance client for pruning.
  At this size an independently encrypted daily `pg_dump` uploaded as a single locked object also gives a direct restore without operating a repository service. [Postgres archive and restore](https://www.postgresql.org/docs/18/app-pgdump.html), [restic S3 and B2](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html#backblaze-b2), [Hetzner restic setup](https://docs.hetzner.com/storage/object-storage/howto-backups/restic/), [restic append-only maintenance](https://restic.readthedocs.io/en/stable/060_forget.html#security-considerations-in-append-only-mode), [rest-server lock behavior](https://github.com/restic/rest-server/blob/master/handlers_test.go#:~:text=ensure%20we%20can%20add%20and%20remove%20lock%20files)
- **Moving later.** For daily objects, copy known-good files to the new endpoint with an S3 client or rclone, fetching specific source versions where needed.
  Configure the destination's access rules and retention before copying, and explicitly preserve any source versions and lock dates that matter.
  For restic, use `restic copy` between repositories, and for Litestream, restore the source database before seeding replication to the new destination.
  Keep the source until an older and a recent copy restore successfully in a clean environment outside Railway, using credentials and decryption material the Owner can obtain without Railway. [rclone copy](https://rclone.org/commands/rclone_copy/), [restic repository copy](https://restic.readthedocs.io/en/stable/045_working_with_repos.html#copying-snapshots-between-repositories), [Litestream restore](https://litestream.io/reference/restore/)

The pricing is modeled, and credential and restore behavior are based on published documentation.
During setup, use a disposable artifact to check what the Railway writer can overwrite, hide or delete, verify the expected restore behavior with the Owner's reader, and check that new copies keep arriving daily.

## Shortlist for the Owner

- **Cloudflare R2 EU** for $0 recurring at today's size, low setup effort and a lock that rejects actual overwrites and deletes by the Railway token during retention.
  The basic token can read old copies and the Owner can remove the lock.
- **Amazon S3 Frankfurt** for hands-on AWS learning, a write-only policy that rejects duplicate keys, and an optional independent version lock.
  Budget for advanced account and IAM setup, with steady-state storage and routine requests costing roughly one to two cents per month today.
- **Backblaze B2 EU Central** for $0 recurring at today's size, signup without a card and real version-level retention.
  Restore by version ID when a write key has hidden or superseded a copy, and account for Amsterdam being the same metro as Railway.
- **Hetzner Object Storage** if a German provider and named German or Finnish location warrant a fixed monthly fee larger than the current Railway budget.

[Which provider holds the off-platform backup copy?](https://github.com/jnsklck/task-management-system/issues/21) is the decision on provider, retention and credential setup.
