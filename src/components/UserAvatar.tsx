import { useState } from 'react';
import { initials } from '../lib/people';
import type { Profile } from '../lib/profile';

interface Props {
  profile: Profile;
  size: 'xs' | 'sm' | 'lg' | 'xl';
}

/** Someone's chosen photo or Google picture, or their initials if there isn't one or it fails to load. */
export function UserAvatar({ profile, size }: Props) {
  // Remember which picture failed, so a new picture gets its own try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc !== null && failedSrc === profile.avatarUrl;
  const label = profile.name ?? profile.email ?? '?';
  return (
    <span className={`avatar user-avatar user-avatar--${size}`} aria-hidden="true">
      {profile.avatarUrl && !failed ? (
        // no-referrer: Google's image server can refuse requests that carry another site's address.
        <img src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(profile.avatarUrl)} />
      ) : (
        initials(label.split('@')[0].replace(/[._-]+/g, ' '))
      )}
    </span>
  );
}
