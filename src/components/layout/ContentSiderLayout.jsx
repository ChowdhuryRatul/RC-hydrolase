/* eslint-disable react/prop-types */
import { useState } from "react";

const ContentSiderLayout = ({
  items,
  defaultSelectedKeys,
  children,
  onClick,
}) => {
  const [selectedKey, setSelectedKey] = useState(defaultSelectedKeys);

  const selectItem = (key) => {
    setSelectedKey(key);
    onClick?.({ key });
  };

  return (
    <div className="distribution-panel">
      {items ? (
        <div className="distribution-tabs" role="tablist">
          {items.map((item) => (
            <button
              aria-selected={selectedKey === item.key}
              className={
                selectedKey === item.key
                  ? "distribution-tab active"
                  : "distribution-tab"
              }
              key={item.key}
              onClick={() => selectItem(item.key)}
              role="tab"
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="distribution-chart">{children}</div>
    </div>
  );
};

export default ContentSiderLayout;
