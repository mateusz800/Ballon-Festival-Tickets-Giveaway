import { readStoredList, writeStoredList } from '../util/storage';

const OPENED_INVITATIONS_KEY = 'balloon-world.opened-invitations';
const GDANSK_INVITATION = 'gdansk-2027';

export function wasInvitationOpened(): boolean {
  return readStoredList(OPENED_INVITATIONS_KEY).includes(GDANSK_INVITATION);
}

export function rememberInvitationOpened(): void {
  writeStoredList(OPENED_INVITATIONS_KEY, [GDANSK_INVITATION]);
}
