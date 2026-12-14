import { initials } from '../lib/people';
import { hasFriend, sortFriends } from '../lib/friends';

interface Props {
  /** Saved friends to offer. */
  friends: string[];
  /** Names already chosen: shown as pressed (when toggling) or left out. */
  chosen: string[];
  /** 'toggle': tap to add or take off again. 'add': tap to add; chosen ones are hidden. */
  mode: 'toggle' | 'add';
  onPick: (name: string) => void;
  id: string;
}

/** Saved friends as one-tap buttons, for adding people to a crew quickly. */
export function FriendChoices({ friends, chosen, mode, onPick, id }: Props) {
  const shown = sortFriends(mode === 'add' ? friends.filter((f) => !hasFriend(chosen, f)) : friends);
  if (shown.length === 0) return null;
  return (
    <div className="friend-choices">
      <p className="friend-choices__label" id={id}>
        Your friends
      </p>
      <ul className="friend-choices__list" aria-labelledby={id}>
        {shown.map((name) => {
          const on = mode === 'toggle' && hasFriend(chosen, name);
          return (
            <li key={name}>
              <button
                type="button"
                className={`friend-choice${on ? ' friend-choice--on' : ''}`}
                onClick={() => onPick(name)}
                aria-pressed={mode === 'toggle' ? on : undefined}
                aria-label={mode === 'add' ? `Add ${name}` : undefined}
              >
                <span className="avatar avatar--xs" aria-hidden="true">
                  {on ? '✓' : initials(name)}
                </span>
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
