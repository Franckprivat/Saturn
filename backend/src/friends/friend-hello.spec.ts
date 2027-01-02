import { FriendsController, helloDelayMs } from './friends.controller';
import type { FriendsService } from './friends.service';
import type { FriendSuggestionsService } from './friend-suggestions.service';
import type { ChatGateway } from '../chat/chat.gateway';

describe('Rappel « écris à ton nouvel ami »', () => {
  it('tombe entre 5 et 15 minutes après l’ajout', () => {
    expect(helloDelayMs(0)).toBe(5 * 60_000);
    expect(helloDelayMs(0.999)).toBeLessThanOrEqual(15 * 60_000);
    expect(helloDelayMs(0.5)).toBe(10 * 60_000);
  });

  const setup = (friends: boolean) => {
    const notify = jest.fn().mockResolvedValue(undefined);
    const service = {
      areFriends: jest.fn().mockResolvedValue(friends),
      getUserBrief: jest.fn((id: string) =>
        Promise.resolve({
          id,
          nickname: id === 'a' ? 'Alice' : 'Bob',
          image: null,
        }),
      ),
    } as unknown as FriendsService;
    const gateway = { notify } as unknown as ChatGateway;
    const ctrl = new FriendsController(
      service,
      {} as FriendSuggestionsService,
      gateway,
    );
    return { ctrl, notify };
  };

  it('prévient chacun des deux amis en nommant l’autre', async () => {
    const { ctrl, notify } = setup(true);
    await ctrl.sendHello('a', 'b');
    expect(notify).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenCalledWith(
      ['a'],
      expect.objectContaining({
        type: 'friend_hello',
        title: 'Écris à Bob',
        href: '/chat/with/b',
        userId: 'b',
      }),
      { tag: 'hello-b' },
    );
    expect(notify).toHaveBeenCalledWith(
      ['b'],
      expect.objectContaining({ title: 'Écris à Alice', href: '/chat/with/a' }),
      { tag: 'hello-a' },
    );
  });

  it('ne dit rien si l’amitié a été retirée entre-temps', async () => {
    const { ctrl, notify } = setup(false);
    await ctrl.sendHello('a', 'b');
    expect(notify).not.toHaveBeenCalled();
  });
});
