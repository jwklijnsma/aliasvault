import { getSshFingerprint } from '@aliasvault/client/items/SshKey';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CopyPasteFormRow from '@/components/forms/CopyPasteFormRow';

import type { ItemRef } from '@aliasvault/client/database/ItemRef';

/**
 * The fingerprint of an SSH public key; nothing when the key is not valid.
 */
const SshKeyFingerprint: React.FC<{ publicKey: string; item: ItemRef }> = ({ publicKey, item }) => {
  const { t } = useTranslation();
  const [fingerprint, setFingerprint] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void getSshFingerprint(publicKey).then((next) => {
      if (isCurrent) {
        setFingerprint(next);
      }
    });
    return (): void => {
      isCurrent = false;
    };
  }, [publicKey]);

  return fingerprint && (
    <div className="mt-6">
      <CopyPasteFormRow id="ssh-fingerprint" label={t('itemTypes.sshKey.fingerprint')} value={fingerprint} item={item} />
    </div>
  );
};

export default SshKeyFingerprint;
