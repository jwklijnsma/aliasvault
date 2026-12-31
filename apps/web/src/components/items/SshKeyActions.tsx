import { generateSshKeyPair, isSshPrivateKey, normalizeSshPrivateKey, readSshPublicKey, type SshKeyPair } from '@aliasvault/client/items/SshKey';
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import Icon from '@/components/shared/Icon';
import { useConfirmModal } from '@/context/ConfirmModalContext';
import { useNotifications } from '@/context/NotificationContext';

type SshKeyActionsProps = {
  /** Whether the form already has a key, which is only replaced after a confirmation. */
  hasKey: boolean;
  onKeyPair: (pair: SshKeyPair) => void;
};

/** Far above any key file, so a wrong pick is not read into memory. */
const MAX_KEY_FILE_BYTES = 64 * 1024;

const BUTTON_CLASSES = 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors';

/**
 * The buttons of the SSH key section that generate a key pair or read the private key from a file.
 */
const SshKeyActions: React.FC<SshKeyActionsProps> = ({ hasKey, onKeyPair }) => {
  const { t } = useTranslation();
  const { showConfirmation } = useConfirmModal();
  const notifications = useNotifications();
  const fileInput = useRef<HTMLInputElement>(null);

  /**
   * Whether the key on the form may be replaced.
   */
  const confirmReplace = async (): Promise<boolean> => !hasKey || showConfirmation(t('itemTypes.sshKey.replaceTitle'), t('itemTypes.sshKey.replaceDescription'), t('common.confirm'), t('common.cancel'));

  /**
   * Put a new key pair on the form.
   */
  const generate = async (): Promise<void> => {
    if (!await confirmReplace()) {
      return;
    }
    try {
      onKeyPair(await generateSshKeyPair());
    } catch {
      // The browser has no Ed25519 support.
      notifications.addErrorMessage(t('common.errors.unknownErrorTryAgain'), true);
    }
  };

  /**
   * Put the key of a file on the form.
   */
  const importFile = async (file: File): Promise<void> => {
    const text = file.size > MAX_KEY_FILE_BYTES ? '' : await file.text();
    if (!isSshPrivateKey(text)) {
      notifications.addErrorMessage(t('itemTypes.sshKey.invalidFile'), true);
      return;
    }
    if (await confirmReplace()) {
      onKeyPair({ privateKey: normalizeSshPrivateKey(text), publicKey: readSshPublicKey(text) ?? '' });
    }
  };

  return (
    <>
      <button type="button" id="ssh-key-import" className={BUTTON_CLASSES} onClick={() => fileInput.current?.click()}>
        <Icon name="upload" className="w-3.5 h-3.5" />
        {t('itemTypes.sshKey.importFile')}
      </button>
      <button type="button" id="ssh-key-generate" className={BUTTON_CLASSES} onClick={() => void generate()}>
        <Icon name="refresh" className="w-3.5 h-3.5" />
        {t('common.generate')}
      </button>
      <input ref={fileInput} type="file" id="ssh-key-file" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0];
        // Clear the input, so that picking the same file again is a change.
        e.target.value = '';
        if (file) {
          void importFile(file);
        }
      }} />
    </>
  );
};

export default SshKeyActions;
