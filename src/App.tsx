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
    this.addInput('input', new ClassicPreset.Input(socket))
    this.addControl('task', new ClassicPreset.InputControl('text', { initial: task }))
    this.addOutput('task', new ClassicPreset.Output(socket))
  }
}

class ConditionNode extends ClassicPreset.Node {
  constructor(public condition: string) {
    super('Condition')
    this.addInput('condition', new ClassicPreset.Input(socket))
    this.addControl('condition', new ClassicPreset.InputControl('text', { initial: condition }))
    this.addOutput('true', new ClassicPreset.Output(socket))
    this.addOutput('false', new ClassicPreset.Output(socket))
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
      createConnection: () => new ClassicPreset.Connection(socket, socket),
      validateConnection: ({ source, target, sourceOutput, targetInput }) => {
        // Prevent connecting to self
        if (source === target) return false;

        // Prevent connecting to already connected inputs
        const targetNode = editor.getNode(target);
        if (targetNode && targetNode.inputs[targetInput]) {
          const connections = editor.getConnections();
          const hasConnection = connections.some(conn =>
            conn.target === target && conn.targetInput === targetInput
          );
          if (hasConnection) return false;
        }

        return true;
      }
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

  // Create default nodes when the editor is ready
  useEffect(() => {
    if (!editorRef.current || !areaRef.current) return

    // Only create default nodes if there are no nodes yet
    if (nodes.length === 0) {
      // Check if there are already nodes (from localStorage)
      const savedWorkflow = localStorage.getItem('workflow')
      if (savedWorkflow) {
        try {
          const workflowData = JSON.parse(savedWorkflow) as WorkflowData
          if (workflowData.nodes.length > 0) {
            // If there are saved nodes, load them instead of creating defaults
            loadWorkflow(workflowData)
            setWorkflowName(workflowData.name)
            return
          }
        } catch (error) {
          console.error('Failed to parse saved workflow:', error)
        }
      }

      // Create a default task node
      const taskNode1 = new TaskNode('Task 1')
      editorRef.current.addNode(taskNode1)
      areaRef.current.translate(taskNode1.id, { x: 200, y: 200 })

      // Create a default condition node
      const conditionNode = new ConditionNode('Condition')
      editorRef.current.addNode(conditionNode)
      areaRef.current.translate(conditionNode.id, { x: 500, y: 200 })
      
      // Create a second task node
      const taskNode2 = new TaskNode('Task 2')
      editorRef.current.addNode(taskNode2)
      areaRef.current.translate(taskNode2.id, { x: 800, y: 200 })

      // Connect first task output to condition input
      try {
        const connection1 = new ClassicPreset.Connection(
          taskNode1,
          'task',
          conditionNode,
          'condition'
        );
        editorRef.current.addConnection(connection1);
        console.log('First connection created:', connection1);
        
        // Connect condition 'true' output to second task input
        const connection2 = new ClassicPreset.Connection(
          conditionNode,
          'true',
          taskNode2,
          'input'
        );
        editorRef.current.addConnection(connection2);
        console.log('Second connection created:', connection2);
      } catch (error) {
        console.error('Failed to create default connections:', error);
      }

      // Update the nodes state
      setNodes([taskNode1, conditionNode, taskNode2])
    }
  }, [editorRef.current, areaRef.current, nodes.length, loadWorkflow, setWorkflowName])

  const addTaskNode = () => {
    if (!editorRef.current || !areaRef.current) return

    const node = new TaskNode('New Task')
    const x = Math.random() * 600
    const y = Math.random() * 400

    editorRef.current.addNode(node)
    areaRef.current.translate(node.id, { x, y })
    setNodes(prev => [...prev, node])
  }

  const addConditionNode = () => {
    if (!editorRef.current || !areaRef.current) return

    const node = new ConditionNode('New Condition')
    const x = Math.random() * 600
    const y = Math.random() * 400

    editorRef.current.addNode(node)
    areaRef.current.translate(node.id, { x, y })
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
