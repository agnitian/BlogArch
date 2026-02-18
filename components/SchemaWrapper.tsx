import React from 'react';

interface SchemaWrapperProps {
  data: Record<string, unknown>;
}

function safeSerialize(value: Record<string, unknown>) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

const SchemaWrapper: React.FC<SchemaWrapperProps> = ({ data }) => {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeSerialize(data) }}
    />
  );
};

export default SchemaWrapper;
