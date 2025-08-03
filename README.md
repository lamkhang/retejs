# Workflow Submission Form with Rete.js

This project implements a workflow submission form similar to n8n using Rete.js. It allows users to create, edit, save, load, and submit workflows with task nodes and condition nodes.

## Features

- **Visual Workflow Editor**: Create and connect nodes in a visual editor
- **Task Nodes**: Add task nodes with customizable properties
- **Condition Nodes**: Add condition nodes with true/false branches
- **Node Properties**: Edit node properties in a sidebar form
- **Save/Load**: Save workflows to localStorage and load them later
- **Workflow Submission**: Submit workflows with additional metadata

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd retejs

# Install dependencies
npm install

# Start the development server
npm run dev
```

## Usage

1. **Adding Nodes**: Click the "Add Task Node" or "Add Condition Node" buttons in the toolbar
2. **Connecting Nodes**: Drag from an output socket to an input socket to create connections
3. **Editing Node Properties**: Select a node to edit its properties in the sidebar
4. **Saving Workflow**: Click the "Save Workflow" button to save the current workflow to localStorage
5. **Loading Workflow**: Click the "Load Workflow" button to load a previously saved workflow
6. **Submitting Workflow**: Click the "Submit Workflow" button to open the submission form

## Implementation Details

### Components

- **App.tsx**: Main application component that sets up the Rete.js editor
- **NodeForm.tsx**: Component for editing node properties
- **SubmissionForm.tsx**: Component for submitting workflows with metadata
- **WorkflowContext.tsx**: Context provider for workflow state management

### Technologies Used

- React
- TypeScript
- Rete.js
- Tailwind CSS

## License

MIT
