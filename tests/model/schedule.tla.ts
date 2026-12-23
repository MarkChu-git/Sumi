/**
 * One post whose time has come, behind others that go out first. Its owner and an
 * agent that may not publish act at any moment. tla-ts visits every state there is.
 */
type Phase = 'idle' | 'queued' | 'asking' | 'over' | 'out';
type Due = 'now' | 'later' | 'none';
let phase: Phase = 'idle';
let due: Due = 'now';
/** Whether whoever chose the time may still publish. */
let mayPublish = true;
/** Whether what is written has been seen by somebody who may publish. */
let isSeen = true;
let isHeld = false;
/** Whether the owner has taken it back, or chosen another time. */
let isTakenBack = false;
let isRightLost = false;
/** What was read before others were asked. */
let tookSeen = true;

let wentUnseen = false;
let wentUnasked = false;
let wentWithoutRight = false;

export const begin = () => {
  if (phase !== 'idle' || due !== 'now') return;
  phase = 'queued';
};
/** The post is looked at when it is its turn, not when the run began. */
export const look = () => {
  if (phase !== 'queued') return;
  if (due !== 'now' || !mayPublish || isHeld) {
    phase = 'over';
    return;
  }
  tookSeen = isSeen;
  phase = 'asking';
};
/** Others have answered. In between anybody may have done anything. */
export const leave = () => {
  if (phase !== 'asking') return;
  phase = 'over';
  if (due !== 'now' || !mayPublish) return;
  phase = 'out';
  due = 'none';
  wentUnseen = !tookSeen;
  wentUnasked = isTakenBack;
  wentWithoutRight = isRightLost;
};

export const agentWrites = () => {
  isSeen = false;
  if (due !== 'none') isHeld = true;
};
export const ownerAgrees = () => {
  isSeen = true;
  isHeld = false;
};
export const ownerCancels = () => {
  if (due === 'none') return;
  due = 'none';
  isHeld = false;
  isTakenBack = true;
};
export const ownerPostpones = () => {
  if (due !== 'now') return;
  due = 'later';
  isSeen = true;
  isHeld = false;
  isTakenBack = true;
};
export const rightIsLost = () => {
  mayPublish = false;
  isRightLost = true;
};

export const nothingUnseenGoesOut = () => !wentUnseen;
export const nothingUnaskedGoesOut = () => !wentUnasked;
export const nothingGoesOutWithoutRight = () => !wentWithoutRight;
