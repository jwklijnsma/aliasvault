import React, { useState } from 'react';

import FormLabel from '@/components/shared/FormLabel';
import Icon from '@/components/shared/Icon';

type EditSecretTextFormRowProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
};

/**
 * Secret text of several lines with a show/hide toggle. A password input cannot be used, as it removes the line breaks.
 */
const EditSecretTextFormRow: React.FC<EditSecretTextFormRowProps> = ({ id, label, value, onChange, onBlur, error }) => {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <>
      <FormLabel htmlFor={id}>{label}</FormLabel>
      <div className="relative">
        <textarea
          id={id}
          rows={6}
          style={isVisible ? undefined : { WebkitTextSecurity: 'disc' } as React.CSSProperties}
          className="outline-0 shadow-sm bg-gray-50 border border-gray-300 text-gray-900 sm:text-sm font-mono rounded-lg block w-full p-2.5 pr-14 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          value={value}
          onChange={e => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
        />
        <button type="button" id={`${id}-toggle`} className="absolute top-1.5 right-1.5 flex items-center justify-center w-10 h-8 text-gray-500 bg-gray-200 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:bg-gray-600 dark:hover:bg-gray-500 dark:text-gray-300" onClick={() => setIsVisible(v => !v)}>
          <Icon name={isVisible ? 'eye' : 'eye-off'} className="w-5 h-5" />
        </button>
      </div>
      {error && <div className="validation-message text-red-600 dark:text-red-400 text-sm mt-1">{error}</div>}
    </>
  );
};

export default EditSecretTextFormRow;
