# Azure DevOps Services reads for pull request files, diff, builds, and a file at a ref (#691)

- **The file read is `ado repo file <path> --ref <ref>`,** the same path, argument and flag
  as `github repo file`, under the `repo` resource ado already has (principle 10). Bitbucket's
  `file get` is the other shape toil has; ado has no `file` group, and adding one for a single
  verb would be a second tree to learn. Services only: Azure DevOps Server has the same items
  API, but no live Server is at hand to verify it, so Server stays `UNSUPPORTED` for now.
- **`repo file` returns `{ path, commitId, objectId, content }`**, Azure DevOps's own field
  names, without its `url`, `_links` and `contentMetadata`. `commitId` says which commit the
  text was read at, which a reviewer needs when `--ref` was a branch.
- **`repo file` makes two requests:** what the path is (with content metadata), then its
  text at the commit that answer named. Asked for content, Services answers a folder with an
  HTTP 500 ("Expected a Blob"), seen live; reading the type first turns that into a plain
  `INVALID_INPUT`, lets a binary file come back as `content: null` with `ADO_FILE_BINARY`
  instead of bytes in a JSON string, and pins both reads to one commit. The binary branch
  relies on `contentMetadata.isBinary` from Microsoft's reference; the sandbox has no binary
  file, so it is unit-tested only.
- **`--ref` is read as:** a full 40-character hex id is a commit, `refs/tags/<name>` a tag,
  and anything else a branch (`refs/heads/` stripped). A short commit id or a bare tag name is
  read as a branch name, which Services then reports as not found; the items API has no
  "guess" version type, and guessing would be the second way to say one thing.
- **Services' `pr diff` diffs from the common commit** (`diffCommonCommit=true`) and reads
  every page. The recorded Server behaviour, tip against tip on one page, is a suspected bug
  (#69 item 13) and stays as recorded on Server; Services is new code, so it reads the way a
  reviewer means "the diff". `allChangesIncluded` on the joined answer is the last page's: `true`
  once every page is in, and `false`, with an `ADO_DIFF_INCOMPLETE` warning, if an empty page
  still said more remain (paging stops there rather than loop). Paging follows `allChangesIncluded`, not the page's length. Folders
  stay in `changes`, as the API sends them. A pull request with no merge commits yet (its merge
  not computed, or in conflict) returns `{ changes: null }` with an `ADO_PR_NO_MERGE_COMMITS`
  warning, where Server returns an empty diff with zero counts as recorded: unknown is not zero
  (principle 12), and the Services code is new.
- **Services' `pr builds` lists the builds of the merge ref** (`refs/pull/<id>/merge`), the
  validation builds branch policies run, rather than the source branch's builds that Server
  lists (the gap #69 items 11 and 27 suspect). It needs no read of the pull request first.
  Statuses posted by other CI stay in `pr get --include checks`; the workflow pages name both.
  The sandbox project has no builds, so the live run proves the request is accepted, not the
  shape of a build.
- **Services' `pr files` reads every page** of the latest iteration's changes, sharing the code
  `pr get --include files` already used.
