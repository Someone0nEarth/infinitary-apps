import type { SettleFact } from "@shared/cards";
import type { FactDotState } from "@shared/factDot";
import {
  type Said,
  type SaidPart,
  type SaidSentence,
  said,
  saidMark,
  saidPart,
} from "@shared/i18n/said";
import { codeOwnerHandles, offersReviewDraft, reviewWho } from "@shared/pullReview";
import { REVIEW_SAID } from "@shared/vocabulary";
import type { TaskDelivery } from "../storage/taskRecords";
import { draftApprovalWords, draftOnlyWords } from "./draftApprovalWords";
import { currentHandoff } from "./draftHandoff";
import { offeredDraftReview, offeredPullReview, owedProjectReview } from "./pullReviews";
import { reviewCoversHead, reviewPassesUnpushed, reviewSameFilesAt } from "./reviewCarry";
import { reviewSlot, type TheirChange } from "./theirChange";

/** Puts one state on a strip's status line, as `SettleFacts.strip` draws it. */
type DrawState = (
  fact: SettleFact,
  dot: FactDotState,
  label: string | Said | undefined,
  value: string,
  rest?: string | SaidSentence,
  attributes?: string,
) => void;

/**
 * The Review state: the independent review's word on a change (delivery
 * rigor phase 2, at any care since INF-1875): the verdict in the open, the
 * head it read and the risk beside CI on rest, never a hold (Q4), or where
 * the review stands while it is live; only a Careful task awaits one.
 */
export function drawReviewState(
  state: DrawState,
  read: {
    /** The delivery facts of the change the strip is about. */
    review: TaskDelivery | null | undefined;
    /** The version on offer. */
    offered: string | undefined;
    /** Someone else's pull request the card is about, with its author's record. */
    their: TheirChange | undefined;
    /** Whether the crew's review of the task's current change runs now. */
    open: boolean;
  },
): void {
  const { review, offered, their, open } = read;
  const label = REVIEW_SAID.label;
  const crewUncovered =
    review?.reviewVerdict === "pass" && offered !== undefined && !reviewCoversHead(review, offered);
  const slot = reviewSlot({
    crew: !review?.reviewVerdict
      ? "none"
      : review.reviewVerdict !== "pass"
        ? "other"
        : crewUncovered
          ? "earlier"
          : "covers",
    record: their?.record ? (their.record.covers ? "covers" : "earlier") : "none",
    open,
    theirs: their !== undefined,
  });
  if (their?.record && (slot === "record" || slot === "record-earlier")) {
    const { record: kept } = their.record;
    const live = kept.liveValidation;
    const version = kept.head.slice(0, 7);
    state(
      "review",
      slot === "record" ? "ok" : "warn",
      label,
      saidMark(slot === "record" ? REVIEW_SAID.verdicts.pass : REVIEW_SAID.earlier),
      [
        slot === "record"
          ? said("settleReviewAuthorRecordRest", {
              handle: their.author.handle,
              version,
              verdict: live?.verdict ?? "",
              live: String(live?.live ?? 0),
              total: String(live?.total ?? 0),
            })
          : said("settleReviewAuthorEarlierRest", {
              handle: their.author.handle,
              version,
              offered: (offered ?? their.review.headSha).slice(0, 7),
            }),
      ],
      'data-review-source="author"',
    );
  } else if (slot === "none-recorded") {
    state("review", "idle", label, saidMark(said("settleReviewNoneRecorded")));
  } else if (review?.reviewVerdict) {
    // A pass that does not cover the version on offer reads as one at
    // an earlier version, never a plain green pass (INF-3141), or at a
    // newer one when it read a commit not pushed past it (INF-7438).
    const uncovered =
      review.reviewVerdict === "pass" &&
      offered !== undefined &&
      !reviewCoversHead(review, offered);
    const newer = uncovered && reviewPassesUnpushed(review, offered);
    const earlier = uncovered && !newer;
    // A pass that covers the version on offer because its files are the same.
    const sameFiles = !uncovered && reviewSameFilesAt(review, offered);
    // A pass a takeover carries names the task that earned it.
    const carried = review.reviewVerdict === "pass" ? review.reviewFrom : undefined;
    const verdict = REVIEW_SAID.verdicts[review.reviewVerdict];
    // On rest: the version it read and its risk, then that it does
    // not cover the version on offer, then the reviewer's note on the risk.
    const more = uncovered || sameFiles || Boolean(review.reviewRiskNote);
    state(
      "review",
      review.reviewVerdict === "pass" && !uncovered
        ? "ok"
        : review.reviewVerdict === "blocked"
          ? "failed"
          : "warn",
      label,
      saidMark(
        newer
          ? said("recordReviewPassedNewer")
          : earlier
            ? REVIEW_SAID.earlier
            : carried
              ? said("recordReviewPassedIn", { key: carried.key })
              : verdict,
      ),
      [
        reviewRestSaid(verdict, review.reviewSha?.slice(0, 7), review.reviewRisk, more),
        ...(uncovered ? [said("settleReviewUncovered", { head: offered.slice(0, 7) })] : []),
        ...(sameFiles
          ? [
              offered
                ? said("recordReviewSameFilesCovers", { head: offered.slice(0, 7) })
                : said("recordReviewSameFilesHere"),
            ]
          : []),
        ...(review.reviewRiskNote ? [review.reviewRiskNote] : []),
      ],
    );
  } else if (slot === "open") {
    state("review", "running", label, saidMark(REVIEW_SAID.open));
  }
}

const RISK_SAID = {
  low: saidPart("riskLow"),
  medium: saidPart("riskMedium"),
  high: saidPart("riskHigh"),
} as const;

/**
 * A review's verdict on rest, with the version it read and its risk where
 * they are known, `Passed 0123456  risk low`, ending its sentence when
 * more follows it (`more`).
 */
function reviewRestSaid(
  verdict: SaidPart,
  head: string | undefined,
  risk: keyof typeof RISK_SAID | undefined,
  more: boolean,
): Said {
  if (head && risk)
    return said(more ? "settleReviewRestAtRiskEnd" : "settleReviewRestAtRisk", {
      verdict,
      head,
      risk: RISK_SAID[risk],
    });
  if (head) return said(more ? "settleReviewRestAtEnd" : "settleReviewRestAt", { verdict, head });
  if (risk)
    return said(more ? "settleReviewRestRiskEnd" : "settleReviewRestRisk", {
      verdict,
      risk: RISK_SAID[risk],
    });
  return more ? said("settleReviewRestEnd", { verdict }) : verdict;
}

/**
 * The Approval state: a review the host requires of the pull request on
 * offer (docs/forge.md, "A review the host requires"), who it waits on or
 * who asked for changes. Its own fact, beside the crew's Review. Returns
 * whether the change is a draft the click would send for review.
 */
export function drawApprovalState(
  state: DrawState,
  delivery: TaskDelivery | null | undefined,
  gateOn: boolean,
): boolean {
  const offeredReview = offeredPullReview(delivery);
  const approval = offeredReview?.projectRule && !gateOn ? undefined : offeredReview;
  // The crew's review draft (docs/forge.md, "A project whose merges need a
  // review"): who the click would ask, before anyone has seen it.
  const handoff = currentHandoff(delivery);
  const sendOnly = handoff?.draft;
  const draft = sendOnly || offersReviewDraft(delivery);
  if (draft) {
    const kept = offeredDraftReview(delivery);
    state(
      "approval",
      "idle",
      saidMark(said("settleApprovalLabel")),
      saidMark(sendOnly ? draftOnlyWords(handoff) : draftApprovalWords(kept, gateOn)),
    );
  } else if (approval) {
    const who = reviewWho(approval);
    // Each reviewer asked as a code owner is marked; all of them in one word.
    const owners = codeOwnerHandles(approval);
    const held =
      approval.state === "changes-requested"
        ? who
          ? saidPart("settleApprovalChangesBy", { who })
          : saidPart("settleApprovalChanges")
        : who
          ? !owners
            ? saidPart("settleApprovalWaitsOn", { who })
            : owners === who
              ? saidPart("settleApprovalWaitsOnOwners", { who })
              : saidPart("settleApprovalWaitsOnSomeOwners", { who, owners })
          : saidPart("settleApprovalNoOne");
    state(
      "approval",
      approval.state === "changes-requested" ? "warn" : "idle",
      saidMark(said("settleApprovalLabel")),
      // The button then merges at once, so the strip promises no wait.
      saidMark(
        approval.signInMaySkip ? said("settleApprovalSignInMaySkip", { state: held }) : held,
      ),
    );
  } else if (owedProjectReview(delivery, gateOn)) {
    state(
      "approval",
      "idle",
      saidMark(said("settleApprovalLabel")),
      saidMark(said("settleApprovalUnread")),
    );
  }
  return draft;
}
