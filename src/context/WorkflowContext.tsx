import React, { createContext, useContext, useState, ReactNode } from 'react';
import { NodeEditor, ClassicPreset } from 'rete';
import { AreaPlugin } from 'rete-area-plugin';
import { socket } from '../socket';

interface WorkflowProviderProps {
  children: ReactNode;
  editor: NodeEditor<any> | null;
  area: AreaPlugin<any, any> | null;
}

interface WorkflowContextType {
  workflowName: string;
  setWorkflowName: (name: string) => void;
  saveWorkflow: () => void;
  loadWorkflow: (data: WorkflowData) => void;
  exportWorkflow: () => WorkflowData;
}

export interface NodeData {
  id: string;
  label: string;
  position: { x: number; y: number };
  type: string;
  controls: Record<string, { type: string; value: any }>;
}

export interface ConnectionData {
  id: string;
  source: string;
  target: string;
  sourceOutput: string;
  targetInput: string;
}

export interface WorkflowData {
  name: string;
  nodes: NodeData[];
  connections: ConnectionData[];
}

const WorkflowContext = createContext<WorkflowContextType | undefined>(undefined);

export const WorkflowProvider: React.FC<WorkflowProviderProps> = ({ children, editor, area }) => {
  const [workflowName, setWorkflowName] = useState<string>('Untitled Workflow');

  // Save workflow to localStorage
  const saveWorkflow = () => {
    if (!editor || !area) return;

    const workflowData = exportWorkflow();
    localStorage.setItem('workflow', JSON.stringify(workflowData));
    alert('Workflow saved successfully!');
  };

  // Export workflow data
  const exportWorkflow = (): WorkflowData => {
    if (!editor || !area) {
      return { name: workflowName, nodes: [], connections: [] };
    }

    const nodes = editor.getNodes();
    const connections = editor.getConnections();

    const nodeData: NodeData[] = nodes.map(node => {
      const position = area.nodeViews.get(node.id)?.position || { x: 0, y: 0 };

      // Extract control values
      const controls: Record<string, { type: string; value: any }> = {};
      Object.entries(node.controls).forEach(([key, control]) => {
        if (control instanceof ClassicPreset.InputControl) {
          controls[key] = {
            type: 'input',
            value: control.value
          };
        }
      });

      return {
        id: node.id,
        label: node.label,
        position,
        type: node.label, // 'Task' or 'Condition'
        controls
      };
    });

    const connectionData: ConnectionData[] = connections.map(connection => ({
      id: connection.id,
      source: connection.source,
      target: connection.target,
      sourceOutput: connection.sourceOutput,
      targetInput: connection.targetInput
    }));

    return {
      name: workflowName,
      nodes: nodeData,
      connections: connectionData
    };
  };

  // Load workflow from data
  const loadWorkflow = (data: WorkflowData) => {
    if (!editor || !area) return;

    // Clear existing nodes and connections
    editor.clear();

    // Create nodes
    data.nodes.forEach(nodeData => {
      // Create the appropriate node type
      let node: ClassicPreset.Node;

      // Use the imported shared socket
      
      if (nodeData.type === 'Task') {
        node = new ClassicPreset.Node(nodeData.label);
        // Add controls based on saved data
        Object.entries(nodeData.controls).forEach(([key, controlData]) => {
          if (controlData.type === 'input') {
            node.addControl(key, new ClassicPreset.InputControl('text', { initial: controlData.value }));
          }
        });
        // Add input and output for task node
        node.addInput('input', new ClassicPreset.Input(socket));
        node.addOutput('task', new ClassicPreset.Output(socket));
      } else if (nodeData.type === 'Condition') {
        node = new ClassicPreset.Node(nodeData.label);
        // Add controls based on saved data
        Object.entries(nodeData.controls).forEach(([key, controlData]) => {
          if (controlData.type === 'input') {
            node.addControl(key, new ClassicPreset.InputControl('text', { initial: controlData.value }));
          }
        });
        // Add inputs and outputs for condition node
        node.addInput('condition', new ClassicPreset.Input(socket));
        node.addOutput('true', new ClassicPreset.Output(socket));
        node.addOutput('false', new ClassicPreset.Output(socket));
      } else {
        // Default node if type is unknown
        node = new ClassicPreset.Node(nodeData.label);
      }

      // Set the node ID to match the saved ID
      node.id = nodeData.id;

      // Add node to editor
      editor.addNode(node);

      // Position the node
      area.translate(node.id, nodeData.position);
    });

    // Create connections
    data.connections.forEach(connectionData => {
      const source = editor.getNode(connectionData.source);
      const target = editor.getNode(connectionData.target);

      if (source && target) {
        const sourceOutput = source.outputs[connectionData.sourceOutput];
        const targetInput = target.inputs[connectionData.targetInput];

        if (sourceOutput && targetInput) {
          editor.addConnection(new ClassicPreset.Connection(
            source,
            connectionData.sourceOutput,
            target,
            connectionData.targetInput
          ));
        }
      }
    });

    // Update the area to reflect changes
    area.update('node');
    area.update('connection');
  };

  return (
    <WorkflowContext.Provider value={{
      workflowName,
      setWorkflowName,
      saveWorkflow,
      loadWorkflow,
      exportWorkflow
    }}>
      {children}
    </WorkflowContext.Provider>
  );
};

export const useWorkflow = () => {
  const context = useContext(WorkflowContext);
  if (context === undefined) {
    throw new Error('useWorkflow must be used within a WorkflowProvider');
  }
  return context;
};