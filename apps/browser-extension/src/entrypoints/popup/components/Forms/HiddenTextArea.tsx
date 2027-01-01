import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Icon from '@/entrypoints/popup/components/Icons/Icon';

type HiddenTextAreaProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Secret text of several lines with a show/hide toggle. A password input cannot be used, as it removes the line breaks.
 */
export const HiddenTextArea: React.FC<HiddenTextAreaProps> = ({ id, label, value, onChange }) => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">{label}</label>
      <div className="relative">
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          style={isVisible ? undefined : { WebkitTextSecurity: 'disc' } as React.CSSProperties}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="w-full px-3 py-2 pr-10 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
        />
        <button
          type="button"
          onClick={() => setIsVisible(!isVisible)}
          className="absolute right-2 top-2 p-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors duration-200"
          title={isVisible ? t('common.hidePassword') : t('common.showPassword')}
        >
          <Icon name={isVisible ? 'eye-off' : 'eye'} className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
