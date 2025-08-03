import React, { useState } from 'react';
import { useWorkflow } from '../context/WorkflowContext';

interface SubmissionFormProps {
  onClose: () => void;
  onSubmit: (formData: SubmissionData) => void;
}

export interface SubmissionData {
  name: string;
  description: string;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
  workflow: any;
}

export const SubmissionForm: React.FC<SubmissionFormProps> = ({ onClose, onSubmit }) => {
  const { workflowName, exportWorkflow } = useWorkflow();
  const [formData, setFormData] = useState<Omit<SubmissionData, 'workflow'>>({ 
    name: workflowName,
    description: '',
    tags: [],
    priority: 'medium'
  });
  const [tagInput, setTagInput] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(t => t !== tag)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const workflow = exportWorkflow();
    onSubmit({
      ...formData,
      workflow
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  return (
    <div className="submission-form-overlay">
      <div className="submission-form">
        <h2>Submit Workflow</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Workflow Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="form-control"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="form-control"
              rows={4}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="tags">Tags</label>
            <div className="tag-input-container">
              <input
                type="text"
                id="tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleKeyDown}
                className="form-control"
                placeholder="Add a tag and press Enter"
              />
              <button 
                type="button" 
                onClick={handleAddTag} 
                className="add-tag-button"
              >
                Add
              </button>
            </div>
            <div className="tags-container">
              {formData.tags.map(tag => (
                <span key={tag} className="tag">
                  {tag}
                  <button 
                    type="button" 
                    onClick={() => handleRemoveTag(tag)} 
                    className="remove-tag"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              name="priority"
              value={formData.priority}
              onChange={handleChange}
              className="form-control"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="cancel-button">
              Cancel
            </button>
            <button type="submit" className="submit-button">
              Submit Workflow
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};