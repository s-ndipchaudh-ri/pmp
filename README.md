# VS Code ChatGPT Pane Extension

A VS Code/Cursor extension that transforms your coding pane into a ChatGPT-like interface, providing an immersive AI chat experience within your editor.

## Features

- **Full Pane Experience**: Uses the entire coding pane for maximum chat visibility
- **VS Code/Cursor Theme Integration**: Automatically adapts to your editor color scheme
- **Modern UI**: Clean, responsive design with smooth animations
- **Keyboard Shortcuts**: Press Enter to send messages, Shift+Enter for new lines
- **Chat Management**: Clear chat and start new conversations
- **Markdown Support**: Basic formatting for bold, italic, and code blocks
- **Responsive Design**: Works on different screen sizes and orientations
- **No Sidebar Changes**: Keeps your current layout intact

## Installation

### From Source

1. Clone this repository:
   ```bash
   git clone <repository-url>
   cd vscode-chatgpt-pane
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Compile the extension:
   ```bash
   npm run compile
   ```

4. Open the project in VS Code/Cursor and press `F5` to run the extension in a new Extension Development Host window.

### Building for Distribution

1. Install vsce globally:
   ```bash
   npm install -g @vscode/vsce
   ```

2. Package the extension:
   ```bash
   vsce package
   ```

3. Install the generated `.vsix` file:

   **In VS Code:**
   - Go to Extensions view (`Ctrl+Shift+X`)
   - Click the "..." menu and select "Install from VSIX..."
   - Choose the generated `.vsix` file

   **In Cursor:**
   - Go to Extensions view (`Ctrl+Shift+X` or `Cmd+Shift+X`)
   - Click the gear icon (⚙️) next to the Extensions title
   - Select "Install from VSIX..."
   - Choose the generated `.vsix` file

## Usage

1. Open VS Code/Cursor
2. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on macOS) to open the command palette
3. Type "Open ChatGPT Pane" and select the command
4. The ChatGPT interface will open in a new tab, using only the coding pane

### Commands

- **Open ChatGPT Pane**: Opens the ChatGPT interface in a new tab
- **Clear Chat**: Clears all messages and starts fresh
- **New Chat**: Starts a new conversation

### Keyboard Shortcuts

- **Enter**: Send message
- **Shift+Enter**: New line in message input
- **Tab**: Navigate between elements

## Customization

### Themes

The extension automatically integrates with VS Code/Cursor themes using CSS custom properties. The interface will adapt to:
- Light themes
- Dark themes
- High contrast themes
- Custom color themes

### Styling

You can customize the appearance by modifying the CSS files in the `media/` directory:
- `main.css`: Main styling and layout
- `vscode.css`: VS Code/Cursor theme integration
- `reset.css`: CSS reset and normalization

## Development

### Project Structure

```
├── src/
│   ├── extension.ts          # Main extension entry point
│   ├── ChatGptPanel.ts      # Document-based chat management
│   └── compiled/
│       └── ChatGptPanel.js  # Frontend JavaScript
├── media/
│   ├── main.css             # Main styles
│   ├── vscode.css           # VS Code/Cursor integration
│   └── reset.css            # CSS reset
├── package.json             # Extension manifest
├── tsconfig.json            # TypeScript configuration
└── README.md               # This file
```

### Adding AI Integration

To integrate with actual AI services (like OpenAI), modify the `_getAIResponse` method in `ChatGptPanel.ts`:

```typescript
private async _getAIResponse(message: string): Promise<string> {
    try {
        const response = await axios.post('https://api.openai.com/v1/chat/completions', {
            model: 'gpt-3.5-turbo',
            messages: [{ role: 'user', content: message }]
        }, {
            headers: {
                'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                'Content-Type': 'application/json'
            }
        });
        
        return response.data.choices[0].message.content;
    } catch (error) {
        return 'Sorry, I encountered an error. Please try again.';
    }
}
```

### Building

- **Development**: `npm run watch` (watches for changes)
- **Production**: `npm run compile` (one-time build)

## Requirements

- VS Code 1.74.0+ or Cursor (latest version)
- Node.js 16.x or higher
- TypeScript 4.9.4 or higher

## Cursor-Specific Notes

Since Cursor is built on VS Code, this extension works seamlessly with it. The main differences are:

- **Extensions view**: Use `Ctrl+Shift+X` (Windows/Linux) or `Cmd+Shift+X` (macOS)
- **Command palette**: Same shortcuts as VS Code
- **Installation**: Use the gear icon (⚙️) in Extensions view instead of the "..." menu
- **Theme support**: Full compatibility with Cursor's theme system

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Troubleshooting

### Extension Not Loading

1. Check the Developer Console for errors (`Help > Toggle Developer Tools`)
2. Ensure all dependencies are installed
3. Verify the extension is properly compiled

### Styling Issues

1. Check if your theme supports all CSS custom properties
2. Try switching to a different theme temporarily
3. Verify the CSS files are properly loaded

### Performance Issues

1. Close other extensions to free up resources
2. Check if the extension is consuming excessive memory
3. Restart Cursor if the extension becomes unresponsive

## Future Enhancements

- [ ] Real-time AI streaming responses
- [ ] Code syntax highlighting in chat
- [ ] File upload and sharing
- [ ] Chat history persistence
- [ ] Multiple AI model support
- [ ] Voice input/output
- [ ] Chat export functionality
- [ ] Custom AI service integration
