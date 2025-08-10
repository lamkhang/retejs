import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NodeEditor, type GetSchemes, ClassicPreset } from 'rete'
import { AreaPlugin, AreaExtensions } from 'rete-area-plugin'
import { ConnectionPlugin, Presets as ConnectionPresets, } from 'rete-connection-plugin'
import { ReactPlugin, Presets } from 'rete-react-plugin'
import { NodeForm } from './components/NodeForm'
import { SubmissionForm, type SubmissionData } from './components/SubmissionForm'
import { WorkflowProvider, useWorkflow, type WorkflowData } from './context/WorkflowContext'
import { socket } from './socket'
import './App.css'

// Define node types
class TaskNode extends ClassicPreset.Node {
  constructor(public task: string) {
    super('Task')
    this.addInput('input', new ClassicPreset.Input(socket, "T", true))
    this.addControl('task', new ClassicPreset.InputControl('text', { initial: task }))
    this.addOutput('task', new ClassicPreset.Output(socket))
  }
}

class ConditionNode extends ClassicPreset.Node {
  constructor(public condition: string) {
    super('Condition')
    // Single input that can accept multiple connections from tasks
    this.addInput('condition', new ClassicPreset.Input(socket, "C", true))
    this.addControl('condition', new ClassicPreset.InputControl('text', { initial: condition }))
    this.addOutput('true', new ClassicPreset.Output(socket, "T"))
    this.addOutput('false', new ClassicPreset.Output(socket, "F"))
  }
}

type Schemes = GetSchemes<
  TaskNode | ConditionNode,
  ConnectionPlugin.Connection<TaskNode | ConditionNode, TaskNode | ConditionNode>
>

type AreaExtra = AreaPlugin.Schemes extends { extra: infer T } ? T : never


function WorkflowEditor() {
  const [nodes, setNodes] = useState<(TaskNode | ConditionNode)[]>([])
  const [selectedNode, setSelectedNode] = useState<ClassicPreset.Node | null>(null)
  const [workflowName, setWorkflowName] = useState<string>('Untitled Workflow')
  const [showSubmissionForm, setShowSubmissionForm] = useState(false)
  const editorRef = useRef<NodeEditor<Schemes> | null>(null)
  const areaRef = useRef<AreaPlugin<Schemes, AreaExtra> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const { saveWorkflow, loadWorkflow, exportWorkflow } = useWorkflow()

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const editor = new NodeEditor<Schemes>()
    const area = new AreaPlugin<Schemes, AreaExtra>(container)

    // Configure connection plugin with proper options for dragging connections
    const connection = new ConnectionPlugin<Schemes>({
      createConnection: () => new ClassicPreset.Connection(socket, socket)
    })

    const render = new ReactPlugin<Schemes>({
      createRoot
    })

    AreaExtensions.selectableNodes(area, AreaExtensions.selector(), {
      accumulating: AreaExtensions.accumulateOnCtrl()
    })

    render.addPreset(Presets.classic.setup());
    connection.addPreset(ConnectionPresets.classic.setup());

    editor.use(area)
    area.use(connection)
    area.use(render)

    AreaExtensions.simpleNodesOrder(area)
    AreaExtensions.showInputControl(area)

    // Handle node selection
    area.addPipe(context => {
      if (context.type === 'nodepicked') {
        const nodeId = context.data.id
        const node = editor.getNode(nodeId)
        if (node) {
          setSelectedNode(node)
        }
      } else if (context.type === 'noderemoved') {
        setSelectedNode(null)
      } else if (context.type === 'pointerdown' && !context.data.target) {
        // Clicked on empty space
        setSelectedNode(null)
      }
      return context
    })

    editorRef.current = editor
    areaRef.current = area

    return () => {
      area.destroy()
    }
  }, [])

  // Load saved workflow when the editor is ready
  useEffect(() => {
    if (!editorRef.current || !areaRef.current) return

    // Check if there are saved nodes (from localStorage)
    const savedWorkflow = localStorage.getItem('workflow')
    if (savedWorkflow) {
      try {
        const workflowData = JSON.parse(savedWorkflow) as WorkflowData
        if (workflowData.nodes.length > 0) {
          // If there are saved nodes, load them
          loadWorkflow(workflowData)
          setWorkflowName(workflowData.name)
        }
      } catch (error) {
        console.error('Failed to parse saved workflow:', error)
      }
    }
  }, [editorRef.current, areaRef.current, loadWorkflow, setWorkflowName])

  const addTaskNode = () => {
    if (!editorRef.current || !areaRef.current) return

    const node = new TaskNode('New Task')

    // Create overlapping effect by positioning nodes close together with slight offsets
    const baseX = 200 + (nodes.length * 20); // Stack horizontally with 20px offset
    const baseY = 150 + (nodes.length * 15); // Stack vertically with 15px offset
    console.log(node)
    console.log(`Task node position: (${baseX}, ${baseY}) - Stack level: ${nodes.length}`)

    // First add the node to the editor
    editorRef.current.addNode(node)

    // Then translate it to the desired position
    areaRef.current.translate(node.id, { x: baseX, y: baseY })

    setNodes(prev => [...prev, node])
  }

  const addConditionNode = () => {
    if (!editorRef.current || !areaRef.current) return

    const node = new ConditionNode('New Condition')

    // Create overlapping effect by positioning nodes close together with slight offsets
    const baseX = 500 + (nodes.length * 20); // Stack horizontally with 20px offset
    const baseY = 150 + (nodes.length * 15); // Stack vertically with 15px offset

    console.log(`Condition node position: (${baseX}, ${baseY}) - Stack level: ${nodes.length}`)

    // First add the node to the editor
    editorRef.current.addNode(node)

    // Then translate it to the desired position
    areaRef.current.translate(node.id, { x: baseX, y: baseY })

    setNodes(prev => [...prev, node])
  }

  const updateNodeData = (nodeId: string, data: any) => {
    if (!editorRef.current) return

    const node = editorRef.current.getNode(nodeId)
    if (!node) return

    // Update the node's control values
    Object.entries(data).forEach(([key, value]) => {
      const control = node.controls[key]
      if (control && control instanceof ClassicPreset.InputControl) {
        control.setValue(value as string)
      }
    })

    // Force a re-render of the node
    if (areaRef.current) {
      areaRef.current.update('control')
    }
  }

  const handleSaveWorkflow = () => {
    saveWorkflow()
  }

  const handleLoadWorkflow = () => {
    const savedWorkflow = localStorage.getItem('workflow')
    if (savedWorkflow) {
      try {
        const workflowData = JSON.parse(savedWorkflow) as WorkflowData
        loadWorkflow(workflowData)
        setWorkflowName(workflowData.name)
      } catch (error) {
        console.error('Failed to load workflow:', error)
        alert('Failed to load workflow')
      }
    } else {
      alert('No saved workflow found')
    }
  }

  const handleWorkflowNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWorkflowName(e.target.value)
  }

  const handleSubmitWorkflow = () => {
    setShowSubmissionForm(true)
  }

  const handleCloseSubmissionForm = () => {
    setShowSubmissionForm(false)
  }

  const handleSubmitForm = (formData: SubmissionData) => {
    // In a real application, you would send this data to a server
    console.log('Workflow submitted:', formData)

    // For demo purposes, just show an alert
    alert(`Workflow "${formData.name}" submitted successfully!`)

    // Close the form
    setShowSubmissionForm(false)
  }

  return (
    <div className="workflow-editor">
      <div className="toolbar">
        <div className="workflow-info">
          <input
            type="text"
            value={workflowName}
            onChange={handleWorkflowNameChange}
            className="workflow-name-input"
            placeholder="Workflow Name"
          />
        </div>
        <div className="buttons">
          <button onClick={addTaskNode}>Add Task Node</button>
          <button onClick={addConditionNode}>Add Condition Node</button>
          <button onClick={handleSaveWorkflow} className="save-button">Save Workflow</button>
          <button onClick={handleLoadWorkflow} className="load-button">Load Workflow</button>
          <button onClick={handleSubmitWorkflow} className="submit-button">Submit Workflow</button>
        </div>
      </div>
      <div className="editor-area">
        <div className="editor-container" ref={containerRef}></div>
        <div className="sidebar">
          <NodeForm selectedNode={selectedNode} onUpdateNode={updateNodeData} />
        </div>
                                        <div className="connections-panel">
          <h3>Connections</h3>
          <div className="connections-list">
            {editorRef.current && editorRef.current.getConnections().map((connection, index) => {
              const sourceNode = editorRef.current?.getNode(connection.source as string);
              const targetNode = editorRef.current?.getNode(connection.target as string);

              // Get the actual input values from the node controls
              let sourceValue = 'Unknown';
              let targetValue = 'Unknown';

              // Extract values based on node type
              if (sourceNode instanceof TaskNode) {
                sourceValue = sourceNode.controls['task']?.value || 'No Task';
              } else if (sourceNode instanceof ConditionNode) {
                sourceValue = sourceNode.controls['condition']?.value || 'No Condition';
              }

              if (targetNode instanceof TaskNode) {
                targetValue = targetNode.controls['task']?.value || 'No Task';
              } else if (targetNode instanceof ConditionNode) {
                targetValue = targetNode.controls['condition']?.value || 'No Condition';
              }

              return (
                <div key={index} className="connection-item">
                  <span className="source-node">
                    {sourceValue}
                  </span>
                  <span className="connection-arrow">→</span>
                  <span className="target-node">
                    {targetValue}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {showSubmissionForm && (
        <SubmissionForm
          onClose={handleCloseSubmissionForm}
          onSubmit={handleSubmitForm}
        />
      )}
    </div>
  )
}

function App() {
  const editorRef = useRef<NodeEditor<Schemes> | null>(null)
  const areaRef = useRef<AreaPlugin<Schemes, AreaExtra> | null>(null)

  return (
    <WorkflowProvider editor={editorRef.current} area={areaRef.current}>
      <WorkflowEditor />
    </WorkflowProvider>
  )
}

export default App
