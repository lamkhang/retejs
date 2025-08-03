import React from 'react';
import { ClassicPreset } from 'rete';

interface NodeFormProps {
  selectedNode: ClassicPreset.Node | null;
  onUpdateNode: (nodeId: string, data: any) => void;
}

export const NodeForm: React.FC<NodeFormProps> = ({ selectedNode, onUpdateNode }) => {
  if (!selectedNode) {
    return (
      <div className="node-form">
        <div className="node-form-empty">Select a node to edit its properties</div>
      </div>
    );
  }

  const handleInputChange = (controlKey: string, value: string) => {
    onUpdateNode(selectedNode.id, { [controlKey]: value });
  };

  const renderControls = () => {
    const controls = Object.entries(selectedNode.controls);

    if (controls.length === 0) {
      return <div className="node-form-empty">No editable properties</div>;
    }

    return controls.map(([key, control]) => {
      if (control instanceof ClassicPreset.InputControl) {
        return (
          <div className="form-group" key={key}>
            <label htmlFor={`control-${key}`}>{key.charAt(0).toUpperCase() + key.slice(1)}</label>
            <input
              id={`control-${key}`}
              type="text"
              className="form-control"
              value={control.value}
              onChange={(e) => handleInputChange(key, e.target.value)}
            />
          </div>
        );
      }
      return null;
    });
  };

  return (
    <div className="node-form">
      <h3>{selectedNode.label}</h3>
      {renderControls()}
    </div>
  );
};