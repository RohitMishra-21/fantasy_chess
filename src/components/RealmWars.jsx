import React, { useState, useEffect, useCallback } from 'react';

const CHARACTERS = {
  HUMAN: { name: 'Human', skill: 'Adaptive Strike' },
  ELF: { name: 'Elf', skill: 'Arcane Step' },
  DWARF: { name: 'Dwarf', skill: 'Shield Wall' },
  DRAGONBORN: { name: 'Dragonborn', skill: 'Elemental Breath' },
  HALFLING: { name: 'Halfling', skill: 'Lucky Dodge' },
  TIEFLING: { name: 'Tiefling', skill: 'Dark Influence' }
};

const BOARD_SIZE = 6;

// Animation system
const useAnimations = () => {
  const [animations, setAnimations] = useState({});

  const triggerAnimation = useCallback((cellKey, animationType, duration = 1000) => {
    setAnimations(prev => ({
      ...prev,
      [cellKey]: animationType
    }));

    setTimeout(() => {
      setAnimations(prev => {
        const newAnimations = { ...prev };
        delete newAnimations[cellKey];
        return newAnimations;
      });
    }, duration);
  }, []);

  return { animations, triggerAnimation };
};

// Character Sprite Components
const CharacterSprite = ({ type, owner, skillUsed, animation, piece }) => {
  const spriteStyle = {
    width: '48px',
    height: '48px',
    imageRendering: 'pixelated',
    filter: owner === 'player' ? 'drop-shadow(0 0 3px #fbbf24)' : 'drop-shadow(0 0 3px #ef4444)',
    objectFit: 'contain',
    transition: 'all 0.3s ease'
  };

  // Try to load custom PNG first, fallback to placeholder if not found
  const getSpritePath = () => {
    const characterName = type.toLowerCase();
    return `/assets/sprites/${owner}/${characterName}.png`;
  };

  const handleImageError = (e) => {
    // Fallback to a solid color square if image not found
    e.target.style.display = 'none';
    e.target.nextSibling.style.display = 'block';
  };

  const containerStyle = {
    position: 'relative',
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    ...(animation && {
      animation: `${animation} ${animation === 'promotion' ? '3s' : '1s'} ease-in-out`
    })
  };

  return (
    <div style={containerStyle}>
      <img 
        src={getSpritePath()}
        alt={`${CHARACTERS[type].name} ${owner}`}
        style={spriteStyle}
        onError={handleImageError}
      />
      {/* Fallback placeholder */}
      <div 
        style={{
          display: 'none',
          width: '40px',
          height: '40px',
          backgroundColor: owner === 'player' ? '#fbbf24' : '#ef4444',
          borderRadius: '4px',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          fontWeight: 'bold',
          color: 'white',
          textShadow: '1px 1px 0px rgba(0,0,0,0.5)',
          fontFamily: 'Courier New, monospace'
        }}
      >
        {CHARACTERS[type].name.charAt(0)}
      </div>
      {skillUsed && (
        <div style={{ 
          position: 'absolute', 
          top: '-4px', 
          right: '-4px', 
          width: '8px', 
          height: '8px', 
          backgroundColor: '#6b7280', 
          border: '1px solid #9ca3af',
          borderRadius: '50%',
          imageRendering: 'pixelated'
        }}></div>
      )}
      {/* Promoted piece indicator */}
      {piece?.promoted && (
        <div style={{ 
          position: 'absolute', 
          top: '-6px', 
          left: '-6px', 
          width: '12px', 
          height: '12px', 
          backgroundColor: '#fbbf24', 
          border: '2px solid #fff',
          borderRadius: '50%',
          fontSize: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'twinkle 2s infinite',
          boxShadow: '0 0 8px #fbbf24'
        }}>⭐</div>
      )}
    </div>
  );
};

const RealmWars = () => {
  const [board, setBoard] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState('player');
  const [selectedPiece, setSelectedPiece] = useState(null);
  const [draggedPiece, setDraggedPiece] = useState(null);
  const [validMoves, setValidMoves] = useState([]);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [skillMode, setSkillMode] = useState(false);
  const [gameLog, setGameLog] = useState([]);
  const [scoreLog, setScoreLog] = useState([]);
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [showPotionMenu, setShowPotionMenu] = useState(false);
  const { animations, triggerAnimation } = useAnimations();

  // Initialize game board
  useEffect(() => {
    initializeBoard();
  }, []);

  const initializeBoard = () => {
    const newBoard = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
    
    // Player pieces (bottom row only - 6 characters)
    const playerChars = Object.keys(CHARACTERS);
    playerChars.forEach((char, i) => {
      newBoard[5][i] = { 
        type: char, 
        owner: 'player', 
        skillUsed: false,
        id: `player-${char}-${Date.now()}`
      };
    });

    // AI pieces (top row only - 6 characters)
    playerChars.forEach((char, i) => {
      newBoard[0][i] = { 
        type: char, 
        owner: 'ai', 
        skillUsed: false,
        id: `ai-${char}-${Date.now()}`
      };
    });

    setBoard(newBoard);
    setGameLog(['⚔️ The mystical battle begins! Use coordinates a1-f6 to navigate the realm!']);
  };

  const addToLog = (message) => {
    setGameLog(prev => [...prev.slice(-4), message]);
  };

  // Check if a player has any valid moves
  const hasValidMoves = (owner) => {
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const piece = board[row][col];
        if (piece && piece.owner === owner) {
          const normalMoves = getValidMoves(row, col, piece, false);
          const skillMoves = !piece.skillUsed ? getValidMoves(row, col, piece, true) : [];
          if (normalMoves.length > 0 || skillMoves.length > 0) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const addToScoreLog = (message, points, killer, victim) => {
    setScoreLog(prev => [...prev.slice(-4), { message, points, killer, victim }]);
  };

  // Helper function to convert coordinates to chess notation
  const getCoordinate = (row, col) => {
    const columns = ['a', 'b', 'c', 'd', 'e', 'f'];
    const rowNumber = row + 1; // Convert 0-5 to 1-6
    return `${columns[col]}${rowNumber}`;
  };

  // Check if piece reached opposite end
  const checkForPromotion = (piece, row) => {
    if (piece.owner === 'player' && row === 0) return true;
    if (piece.owner === 'ai' && row === BOARD_SIZE - 1) return true;
    return false;
  };

  // Handle promotion effects (bidirectional movement + skill regeneration)
  const handlePromotion = (piece, row, cellKey) => {
    if (checkForPromotion(piece, row) && !piece.promoted) {
      piece.promoted = true;
      piece.skillUsed = false; // Regenerate special attack
      
      // Trigger epic promotion animation
      triggerAnimation(cellKey, 'promotion', 3000);
      
      const ownerName = piece.owner === 'player' ? 'Player' : 'AI';
      addToLog(`⭐ ${ownerName}'s ${CHARACTERS[piece.type].name} reaches the sacred realm! Gains bidirectional movement and ability recharge!`);
      
      return true;
    }
    return false;
  };

  // Recharge ability animation
  const triggerRechargeAnimation = (cellKey) => {
    triggerAnimation(cellKey, 'abilityRecharge', 2000);
  };

  // Buy potion to recharge ability
  const buyPotion = (targetPiece) => {
    if (playerScore >= 3 && !targetPiece.skillUsed) return; // Can't buy if already charged
    if (playerScore >= 3) {
      setPlayerScore(prev => prev - 3);
      targetPiece.skillUsed = false;
      
      // Find the piece on board and trigger animation
      board.forEach((row, rowIndex) => {
        row.forEach((piece, colIndex) => {
          if (piece && piece.id === targetPiece.id) {
            triggerRechargeAnimation(`${rowIndex}-${colIndex}`);
            addToLog(`🧪 Player bought potion! ${CHARACTERS[piece.type].name} ability recharged at ${getCoordinate(rowIndex, colIndex)}`);
          }
        });
      });
      
      setShowPotionMenu(false);
      setBoard([...board]); // Force re-render
    }
  };

  const getValidMovesForBoard = (boardState, row, col, piece, isSkill = false) => {
    const moves = [];
    const isPromoted = piece.promoted;
    
    if (!isSkill) {
      // Normal movement
      const forwardDirection = piece.owner === 'player' ? -1 : 1;
      const backwardDirection = piece.owner === 'player' ? 1 : -1;
      
      // Forward movement
      const forwardRow = row + forwardDirection;
      if (forwardRow >= 0 && forwardRow < BOARD_SIZE) {
        // Forward move (only if empty)
        if (!boardState[forwardRow][col]) {
          moves.push([forwardRow, col]);
        }
        
        // Diagonal attacks (only if enemy present)
        if (col > 0 && boardState[forwardRow][col - 1] && boardState[forwardRow][col - 1].owner !== piece.owner) {
          moves.push([forwardRow, col - 1]);
        }
        if (col < BOARD_SIZE - 1 && boardState[forwardRow][col + 1] && boardState[forwardRow][col + 1].owner !== piece.owner) {
          moves.push([forwardRow, col + 1]);
        }
      }

      // Backward movement for promoted pieces
      if (isPromoted) {
        const backwardRow = row + backwardDirection;
        if (backwardRow >= 0 && backwardRow < BOARD_SIZE) {
          // Backward move (only if empty)
          if (!boardState[backwardRow][col]) {
            moves.push([backwardRow, col]);
          }
          
          // Backward diagonal attacks (only if enemy present)
          if (col > 0 && boardState[backwardRow][col - 1] && boardState[backwardRow][col - 1].owner !== piece.owner) {
            moves.push([backwardRow, col - 1]);
          }
          if (col < BOARD_SIZE - 1 && boardState[backwardRow][col + 1] && boardState[backwardRow][col + 1].owner !== piece.owner) {
            moves.push([backwardRow, col + 1]);
          }
        }
      }
    } else {
      // Skill moves (same logic as original but using boardState)
      switch (piece.type) {
        case 'HUMAN': // Adaptive Strike - only immediate adjacent squares
          const adjacentDirections = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
          adjacentDirections.forEach(([dr, dc]) => {
            const newR = row + dr;
            const newC = col + dc;
            if (newR >= 0 && newR < BOARD_SIZE && newC >= 0 && newC < BOARD_SIZE) {
              if (!boardState[newR][newC] || boardState[newR][newC].owner !== piece.owner) {
                moves.push([newR, newC]);
              }
            }
          });
          break;
        case 'ELF': // Arcane Step - teleport within 2 spaces (empty only)
          for (let r = Math.max(0, row - 2); r <= Math.min(BOARD_SIZE - 1, row + 2); r++) {
            for (let c = Math.max(0, col - 2); c <= Math.min(BOARD_SIZE - 1, col + 2); c++) {
              if ((r !== row || c !== col) && !boardState[r][c]) {
                moves.push([r, c]);
              }
            }
          }
          break;
        case 'DWARF': // Shield Wall - move backwards or stay for defense
          const backDirection = piece.owner === 'player' ? 1 : -1;
          const backRow = row + backDirection;
          if (backRow >= 0 && backRow < BOARD_SIZE && !boardState[backRow][col]) {
            moves.push([backRow, col]);
          }
          moves.push([row, col]); // Stay in place for defense
          break;
        case 'DRAGONBORN': // Elemental Breath - 3-square line attack
          const directions = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
          directions.forEach(([dr, dc]) => {
            for (let i = 1; i <= 3; i++) {
              const newR = row + dr * i;
              const newC = col + dc * i;
              if (newR >= 0 && newR < BOARD_SIZE && newC >= 0 && newC < BOARD_SIZE) {
                moves.push([newR, newC]);
              }
            }
          });
          break;
        case 'HALFLING': // Lucky Dodge - 2 squares any direction
          for (let r = Math.max(0, row - 2); r <= Math.min(BOARD_SIZE - 1, row + 2); r++) {
            for (let c = Math.max(0, col - 2); c <= Math.min(BOARD_SIZE - 1, col + 2); c++) {
              if ((r !== row || c !== col) && (!boardState[r][c] || boardState[r][c].owner !== piece.owner)) {
                moves.push([r, c]);
              }
            }
          }
          break;
        case 'TIEFLING': // Dark Influence - charm adjacent enemies
          const adjacent = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
          adjacent.forEach(([dr, dc]) => {
            const newR = row + dr;
            const newC = col + dc;
            if (newR >= 0 && newR < BOARD_SIZE && newC >= 0 && newC < BOARD_SIZE) {
              const target = boardState[newR][newC];
              if (target && target.owner !== piece.owner) {
                moves.push([newR, newC]);
              }
            }
          });
          break;
      }
    }
    
    return moves;
  };

  const getValidMoves = (row, col, piece, isSkill = false) => {
    return getValidMovesForBoard(board, row, col, piece, isSkill);
  };

  const handlePieceClick = (row, col) => {
    const piece = board[row][col];
    
    if (!piece || piece.owner !== 'player' || currentPlayer !== 'player') return;
    
    setSelectedPiece({ row, col, piece });
    const moves = getValidMoves(row, col, piece, skillMode);
    setValidMoves(moves);
  };

  const handleCellClick = (row, col) => {
    if (!selectedPiece || currentPlayer !== 'player') return;
    
    const isValidMove = validMoves.some(([r, c]) => r === row && c === col);
    if (!isValidMove) return;
    
    makeMove(selectedPiece.row, selectedPiece.col, row, col, skillMode);
  };

  const makeMove = async (fromRow, fromCol, toRow, toCol, isSkill) => {
    const newBoard = board.map(row => [...row]);
    const movingPiece = newBoard[fromRow][fromCol];
    const targetPiece = newBoard[toRow][toCol];
    const cellKey = `${toRow}-${toCol}`;
    const fromCellKey = `${fromRow}-${fromCol}`;

    // Trigger skill animation first if using skill
    if (isSkill) {
      triggerAnimation(fromCellKey, getSkillAnimation(movingPiece.type), 800);
      // Add screen shake for dramatic effect
      document.body.style.animation = 'screenShake 0.5s ease-in-out';
      setTimeout(() => { document.body.style.animation = ''; }, 500);
      await new Promise(resolve => setTimeout(resolve, 400)); // Wait for skill animation
    }

    if (isSkill) {
      if (movingPiece.type === 'DRAGONBORN') {
        // Breath attack - clear line with fire animation
        const dr = Math.sign(toRow - fromRow);
        const dc = Math.sign(toCol - fromCol);
        for (let i = 1; i <= 3; i++) {
          const r = fromRow + dr * i;
          const c = fromCol + dc * i;
          if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
            if (newBoard[r][c] && newBoard[r][c].owner !== movingPiece.owner) {
              // Trigger kill animation
              triggerAnimation(`${r}-${c}`, 'fireKill', 1000);
              await new Promise(resolve => setTimeout(resolve, 100)); // Stagger animations
              newBoard[r][c] = null;
            }
          }
        }
        const ownerName = movingPiece.owner === 'player' ? 'Player' : 'AI';
        const fromCoord = getCoordinate(fromRow, fromCol);
        addToLog(`🔥 ${ownerName} ${CHARACTERS[movingPiece.type].name} unleashes Elemental Breath from ${fromCoord}!`);
      } else if (movingPiece.type === 'TIEFLING' && targetPiece) {
        // Charm enemy - eliminate them with dark animation
        triggerAnimation(cellKey, 'darkKill', 1200);
        await new Promise(resolve => setTimeout(resolve, 600));
        const ownerName = movingPiece.owner === 'player' ? 'Player' : 'AI';
        const fromCoord = getCoordinate(fromRow, fromCol);
        const toCoord = getCoordinate(toRow, toCol);
        addToLog(`😈 ${ownerName} ${CHARACTERS[movingPiece.type].name} uses Dark Influence ${fromCoord}→${toCoord}!`);
        newBoard[toRow][toCol] = null;
      } else {
        // Normal skill move
        if (targetPiece) {
          triggerAnimation(cellKey, 'skillKill', 1000);
          await new Promise(resolve => setTimeout(resolve, 500));
          newBoard[toRow][toCol] = null;
        }
        newBoard[toRow][toCol] = movingPiece;
        newBoard[fromRow][fromCol] = null;
        
        const ownerName = movingPiece.owner === 'player' ? 'Player' : 'AI';
        const fromCoord = getCoordinate(fromRow, fromCol);
        const toCoord = getCoordinate(toRow, toCol);
        addToLog(`✨ ${ownerName} ${CHARACTERS[movingPiece.type].name} uses ${CHARACTERS[movingPiece.type].skill} ${fromCoord}→${toCoord}`);
      }
      
      movingPiece.skillUsed = true;
    } else {
      // Normal move with combat animation
      const ownerName = movingPiece.owner === 'player' ? 'Player' : 'AI';
      const fromCoord = getCoordinate(fromRow, fromCol);
      const toCoord = getCoordinate(toRow, toCol);
      
      if (targetPiece) {
        triggerAnimation(cellKey, 'combatKill', 800);
        // Add impact effect
        document.body.style.animation = 'combatFlash 0.3s ease-in-out';
        setTimeout(() => { document.body.style.animation = ''; }, 300);
        await new Promise(resolve => setTimeout(resolve, 400));
        addToLog(`⚔️ ${ownerName} ${CHARACTERS[movingPiece.type].name} defeats ${CHARACTERS[targetPiece.type].name} ${fromCoord}→${toCoord}`);
      } else {
        addToLog(`🚶 ${ownerName} ${CHARACTERS[movingPiece.type].name} ${fromCoord}→${toCoord}`);
      }
      newBoard[toRow][toCol] = movingPiece;
      newBoard[fromRow][fromCol] = null;
    }
    
    // Check for promotion after move
    handlePromotion(movingPiece, toRow, cellKey);
    
    setBoard(newBoard);
    setSelectedPiece(null);
    setValidMoves([]);
    setSkillMode(false);
    
    // Check for win condition
    const aiPieces = newBoard.flat().filter(p => p && p.owner === 'ai');
    const playerPieces = newBoard.flat().filter(p => p && p.owner === 'player');
    
    if (aiPieces.length === 0) {
      setWinner('player');
      setGameOver(true);
      addToLog('🎉 VICTORY! The realm bows to your tactical mastery!');
    } else if (playerPieces.length === 0) {
      setWinner('ai');
      setGameOver(true);
      addToLog('💀 DEFEAT! Darkness engulfs the mystical realm...');
    } else {
      // Check for stalemate - if next player has no moves
      const nextPlayer = currentPlayer === 'player' ? 'ai' : 'player';
      
      // Check moves with the new board state
      const hasValidMovesInNewBoard = () => {
        for (let row = 0; row < BOARD_SIZE; row++) {
          for (let col = 0; col < BOARD_SIZE; col++) {
            const piece = newBoard[row][col];
            if (piece && piece.owner === nextPlayer) {
              const normalMoves = getValidMovesForBoard(newBoard, row, col, piece, false);
              const skillMoves = !piece.skillUsed ? getValidMovesForBoard(newBoard, row, col, piece, true) : [];
              if (normalMoves.length > 0 || skillMoves.length > 0) {
                return true;
              }
            }
          }
        }
        return false;
      };
      
      if (!hasValidMovesInNewBoard()) {
        setWinner('stalemate');
        setGameOver(true);
        addToLog('⚖️ STALEMATE! Neither side can claim victory in this mystical deadlock!');
      } else {
        setCurrentPlayer(nextPlayer);
      }
    }
  };

  const getSkillAnimation = (characterType) => {
    switch (characterType) {
      case 'HUMAN': return 'adaptiveStrike';
      case 'ELF': return 'arcaneStep';
      case 'DWARF': return 'shieldWall';
      case 'DRAGONBORN': return 'dragonBreath';
      case 'HALFLING': return 'luckyDodge';
      case 'TIEFLING': return 'darkInfluence';
      default: return 'skillGlow';
    }
  };

  // AI Turn with animations
  useEffect(() => {
    if (currentPlayer === 'ai' && !gameOver) {
      const timer = setTimeout(() => {
        makeAIMove();
      }, 1200); // Slightly longer delay for smoother experience
      return () => clearTimeout(timer);
    }
  }, [currentPlayer, board, gameOver]);

  const makeAIMove = async () => {
    const aiPieces = [];
    board.forEach((row, r) => {
      row.forEach((piece, c) => {
        if (piece && piece.owner === 'ai') {
          const moves = getValidMoves(r, c, piece, false);
          const skillMoves = !piece.skillUsed ? getValidMoves(r, c, piece, true) : [];
          aiPieces.push({ row: r, col: c, piece, moves, skillMoves });
        }
      });
    });

    if (aiPieces.length === 0) return;

    // Enhanced AI Strategy
    let bestMove = null;
    let bestScore = -1;

    aiPieces.forEach(({ row, col, piece, moves, skillMoves }) => {
      // Check normal moves
      moves.forEach(([toRow, toCol]) => {
        let score = 0;
        if (board[toRow][toCol] && board[toRow][toCol].owner === 'player') {
          score += 15; // Higher attack bonus
        }
        if (toRow > row) score += 2; // Advance bonus
        
        // Bonus for reaching enemy back row
        if (toRow === BOARD_SIZE - 1) score += 5;
        
        if (score > bestScore) {
          bestScore = score;
          bestMove = { fromRow: row, fromCol: col, toRow, toCol, isSkill: false };
        }
      });

      // Check skill moves with higher priority
      if (!piece.skillUsed) {
        skillMoves.forEach(([toRow, toCol]) => {
          let score = 0;
          if (board[toRow][toCol] && board[toRow][toCol].owner === 'player') {
            score += 20; // Higher skill attack bonus
          }
          score += 3; // Skill usage bonus
          
          if (score > bestScore) {
            bestScore = score;
            bestMove = { fromRow: row, fromCol: col, toRow, toCol, isSkill: true };
          }
        });
      }
    });

    // Fallback to random move
    if (!bestMove) {
      const randomPiece = aiPieces[Math.floor(Math.random() * aiPieces.length)];
      const allMoves = [...randomPiece.moves, ...randomPiece.skillMoves];
      if (allMoves.length > 0) {
        const randomMove = allMoves[Math.floor(Math.random() * allMoves.length)];
        const isSkillMove = !randomPiece.moves.some(([r, c]) => r === randomMove[0] && c === randomMove[1]);
        bestMove = {
          fromRow: randomPiece.row,
          fromCol: randomPiece.col,
          toRow: randomMove[0],
          toCol: randomMove[1],
          isSkill: isSkillMove && !randomPiece.piece.skillUsed
        };
      }
    }

    if (bestMove) {
      await makeMove(bestMove.fromRow, bestMove.fromCol, bestMove.toRow, bestMove.toCol, bestMove.isSkill);
      setCurrentPlayer('player');
    }
  };

  const handleDragStart = (e, row, col) => {
    const piece = board[row][col];
    if (!piece || piece.owner !== 'player' || currentPlayer !== 'player') {
      e.preventDefault();
      return;
    }
    
    setDraggedPiece({ row, col, piece });
    setSelectedPiece({ row, col, piece });
    const moves = getValidMoves(row, col, piece, skillMode);
    setValidMoves(moves);
    
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, row, col) => {
    e.preventDefault();
    if (!draggedPiece) return;
    
    const isValidMove = validMoves.some(([r, c]) => r === row && c === col);
    if (isValidMove) {
      makeMove(draggedPiece.row, draggedPiece.col, row, col, skillMode);
    }
    
    setDraggedPiece(null);
  };

  const toggleSkillMode = () => {
    if (selectedPiece && !selectedPiece.piece.skillUsed) {
      const newSkillMode = !skillMode;
      setSkillMode(newSkillMode);
      const moves = getValidMoves(selectedPiece.row, selectedPiece.col, selectedPiece.piece, newSkillMode);
      setValidMoves(moves);
    }
  };

  const resetGame = () => {
    setGameOver(false);
    setWinner(null);
    setCurrentPlayer('player');
    setSelectedPiece(null);
    setValidMoves([]);
    setSkillMode(false);
    initializeBoard();
  };

  const containerStyle = {
    minHeight: '100vh',
    background: 'linear-gradient(to bottom, #4338ca, #581c87, #000000)',
    color: '#fed7aa',
    padding: '8px',
    position: 'relative',
    overflow: 'hidden',
    fontFamily: 'Courier New, monospace'
  };

  const mainContainerStyle = {
    display: 'flex',
    flexDirection: window.innerWidth < 1024 ? 'column' : 'row',
    gap: '16px',
    maxWidth: '1400px',
    margin: '0 auto',
    position: 'relative',
    zIndex: 10
  };

  const headerStyle = {
    textAlign: 'center',
    marginBottom: '16px',
    position: 'relative',
    zIndex: 10
  };

  const titleStyle = {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    marginBottom: '4px',
    color: 'white',
    textShadow: '2px 2px 0px #ff6600, 4px 4px 0px #cc3300, 6px 6px 10px rgba(0,0,0,0.5)',
    letterSpacing: '3px'
  };

  const subtitleStyle = {
    fontSize: '1rem',
    color: '#fb923c',
    textShadow: '1px 1px 0px #cc3300',
    letterSpacing: '1px',
    marginBottom: '4px'
  };

  const boardContainerStyle = {
    flex: 1,
    display: 'flex',
    justifyContent: 'center'
  };

  const boardStyle = {
    padding: '8px',
    background: 'linear-gradient(135deg, #7c3aed, #4338ca)',
    border: '3px solid #fb923c',
    borderRadius: '8px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    width: 'fit-content'
  };

  const gridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, 1fr)',
    gap: '1px',
    border: '2px solid #ea580c',
    borderRadius: '4px',
    overflow: 'hidden'
  };

  const sidePanelStyle = {
    width: window.innerWidth < 1024 ? '100%' : '300px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  };

  const panelStyle = {
    background: 'linear-gradient(135deg, #7c3aed, #4338ca)',
    border: '2px solid #fb923c',
    borderRadius: '6px',
    padding: '12px'
  };

  const panelTitleStyle = {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#fb923c',
    marginBottom: '8px',
    textShadow: '1px 1px 0px rgba(0,0,0,0.5)'
  };

  const buttonStyle = {
    width: '100%',
    padding: '10px 14px',
    background: 'linear-gradient(to right, #7c3aed, #4338ca)',
    color: '#fed7aa',
    fontWeight: 'bold',
    borderRadius: '6px',
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    fontFamily: 'Courier New, monospace',
    fontSize: '0.9rem',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
  };

  const skillButtonStyle = {
    ...buttonStyle,
    background: skillMode 
      ? 'linear-gradient(to right, #ea580c, #dc2626)'
      : 'linear-gradient(to right, #7c3aed, #4338ca)',
    animation: skillMode ? 'pulse 2s infinite' : 'none'
  };

  return (
    <div style={containerStyle}>
      {/* Starfield Background */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {[...Array(30)].map((_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              backgroundColor: 'white',
              borderRadius: '50%',
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              width: `${Math.random() * 2 + 1}px`,
              height: `${Math.random() * 2 + 1}px`,
              animation: `twinkle ${Math.random() * 3 + 2}s infinite`,
              animationDelay: `${Math.random() * 3}s`
            }}
          />
        ))}
      </div>

      {/* Header */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>REALM WARS</h1>
        <p style={subtitleStyle}>THE MYSTICAL ADVENTURE</p>
        <p style={{ fontSize: '0.8rem', color: '#a78bfa' }}>
          An AI-powered 16-bit retro fantasy tactical battle
        </p>
      </div>

      <div style={mainContainerStyle}>
        {/* Rules Scroll - Left Panel */}
        <div style={{
          width: window.innerWidth < 1024 ? '100%' : '280px',
          flexShrink: 0
        }}>
          <div style={{
            background: `
              linear-gradient(135deg, #d4af37 0%, #f4e4bc 15%, #fff8dc 50%, #f4e4bc 85%, #d4af37 100%),
              radial-gradient(ellipse at top, #8b4513 0%, transparent 70%),
              radial-gradient(ellipse at bottom, #8b4513 0%, transparent 70%)
            `,
            border: '3px solid #8b4513',
            borderRadius: '15px',
            padding: '20px 16px',
            position: 'relative',
            boxShadow: 'inset 0 0 20px rgba(139, 69, 19, 0.3), 0 8px 16px rgba(0, 0, 0, 0.3)',
            fontSize: '0.75rem',
            fontFamily: 'Courier New, monospace',
            color: '#5d4037',
            lineHeight: '1.3',
            maxHeight: '70vh',
            overflowY: 'auto'
          }}>
            {/* Scroll top decoration */}
            <div style={{
              position: 'absolute',
              top: '-8px',
              left: '10px',
              right: '10px',
              height: '16px',
              background: 'linear-gradient(90deg, #8b4513 0%, #d4af37 50%, #8b4513 100%)',
              borderRadius: '8px',
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)'
            }}></div>
            
            {/* Scroll bottom decoration */}
            <div style={{
              position: 'absolute',
              bottom: '-8px',
              left: '10px',
              right: '10px',
              height: '16px',
              background: 'linear-gradient(90deg, #8b4513 0%, #d4af37 50%, #8b4513 100%)',
              borderRadius: '8px',
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)'
            }}></div>

            <div style={{ 
              textAlign: 'center', 
              fontSize: '1rem', 
              fontWeight: 'bold', 
              marginBottom: '12px',
              color: '#3e2723',
              textShadow: '1px 1px 0px rgba(255, 255, 255, 0.5)'
            }}>
              ⚔️ REALM WARS CODEX ⚔️
            </div>

            <div style={{ marginBottom: '12px' }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '0.8rem', 
                marginBottom: '6px',
                color: '#3e2723',
                borderBottom: '1px solid #8b4513',
                paddingBottom: '2px'
              }}>
                📜 BASIC RULES
              </div>
              <div style={{ marginBottom: '4px' }}>• Move pieces 1 square forward only</div>
              <div style={{ marginBottom: '4px' }}>• Attack diagonally when enemy present</div>
              <div style={{ marginBottom: '4px' }}>• Each character has ONE unique skill</div>
              <div style={{ marginBottom: '4px' }}>• Skills can be used only once per piece</div>
              <div style={{ marginBottom: '4px' }}>• Reaching the opposite end grants bidirectional movement & skill recharge</div>
              <div style={{ marginBottom: '4px' }}>• Eliminate all enemy pieces to win</div>
              <div style={{ marginBottom: '4px' }}>• No valid moves left = stalemate</div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '0.8rem', 
                marginBottom: '6px',
                color: '#3e2723',
                borderBottom: '1px solid #8b4513',
                paddingBottom: '2px'
              }}>
                ⚡ CHAMPION ABILITIES
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>🗡️ HUMAN - Adaptive Strike</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Move to any adjacent square (8 directions)</div>
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>🏹 ELF - Arcane Step</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Teleport to any empty square within 2 spaces</div>
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>⚔️ DWARF - Shield Wall</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Move backward or stay in place defensively</div>
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>🐲 DRAGONBORN - Elemental Breath</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Destroy enemies in a 3-square line</div>
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>🗡️ HALFLING - Lucky Dodge</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Move up to 2 squares in any direction</div>
              </div>
              
              <div style={{ marginBottom: '6px' }}>
                <div style={{ fontWeight: 'bold', color: '#8b4513' }}>😈 TIEFLING - Dark Influence</div>
                <div style={{ fontSize: '0.7rem', marginLeft: '8px' }}>Corrupt and eliminate adjacent enemies</div>
              </div>
            </div>

            <div style={{ marginBottom: '8px' }}>
              <div style={{ 
                fontWeight: 'bold', 
                fontSize: '0.8rem', 
                marginBottom: '6px',
                color: '#3e2723',
                borderBottom: '1px solid #8b4513',
                paddingBottom: '2px'
              }}>
                🎮 HOW TO PLAY
              </div>
              <div style={{ marginBottom: '4px' }}>1. Click a piece to select it</div>
              <div style={{ marginBottom: '4px' }}>2. Yellow squares show valid moves</div>
              <div style={{ marginBottom: '4px' }}>3. Click "USE SKILL" for special abilities</div>
              <div style={{ marginBottom: '4px' }}>4. Drag & drop pieces to move them</div>
              <div style={{ marginBottom: '4px' }}>5. Defeat all AI pieces to achieve victory!</div>
            </div>

            <div style={{ 
              textAlign: 'center', 
              fontSize: '0.7rem', 
              fontStyle: 'italic',
              color: '#6d4c41',
              marginTop: '8px',
              borderTop: '1px solid #8b4513',
              paddingTop: '6px'
            }}>
              "Master the mystic arts of tactical warfare"
            </div>
          </div>
        </div>

        {/* Game Board */}
        <div style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start'
        }}>
          <div style={boardStyle}>
            {/* Board with coordinates */}
            <div style={{ position: 'relative' }}>
              {/* Row numbers on the left */}
              <div style={{
                position: 'absolute',
                left: '-25px',
                top: '2px',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-around',
                alignItems: 'center'
              }}>
                {[6, 5, 4, 3, 2, 1].map(num => (
                  <div key={num} style={{
                    color: '#fed7aa',
                    fontSize: '0.9rem',
                    fontWeight: 'bold',
                    textShadow: '1px 1px 0px rgba(0,0,0,0.8)',
                    height: '60px',
                    display: 'flex',
                    alignItems: 'center'
                  }}>
                    {num}
                  </div>
                ))}
              </div>

              {/* Column letters at the bottom */}
              <div style={{
                position: 'absolute',
                bottom: '-25px',
                left: '2px',
                width: '100%',
                display: 'flex',
                justifyContent: 'space-around',
                alignItems: 'center'
              }}>
                {['a', 'b', 'c', 'd', 'e', 'f'].map(letter => (
                  <div key={letter} style={{
                    color: '#fed7aa',
                    fontSize: '0.9rem',
                    fontWeight: 'bold',
                    textShadow: '1px 1px 0px rgba(0,0,0,0.8)',
                    width: '60px',
                    textAlign: 'center'
                  }}>
                    {letter}
                  </div>
                ))}
              </div>

              <div style={gridStyle}>
              {board.map((row, rowIndex) =>
                row.map((piece, colIndex) => {
                  const isValidMove = validMoves.some(([r, c]) => r === rowIndex && c === colIndex);
                  const isSelected = selectedPiece && selectedPiece.row === rowIndex && selectedPiece.col === colIndex;
                  const isLight = (rowIndex + colIndex) % 2 === 0;
                  const cellKey = `${rowIndex}-${colIndex}`;
                  const animation = animations[cellKey];
                  
                  const cellStyle = {
                    width: '60px',
                    height: '60px',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    backgroundColor: isLight ? '#fef3c7' : '#d97706',
                    ...(isValidMove && {
                      boxShadow: 'inset 0 0 0 3px #facc15, 0 0 15px #facc15',
                      backgroundColor: '#fef08a',
                      animation: 'validMovePulse 1.5s infinite'
                    }),
                    ...(isSelected && {
                      boxShadow: 'inset 0 0 0 3px #fb923c, 0 0 20px #fb923c, 0 0 40px rgba(251, 146, 60, 0.5)',
                      backgroundColor: '#fed7aa',
                      animation: 'epicGlow 2s infinite'
                    }),
                    ...(animation && {
                      animation: `${animation} 1s ease-in-out`
                    })
                  };
                  
                  return (
                    <div
                      key={cellKey}
                      style={cellStyle}
                      onClick={() => piece ? handlePieceClick(rowIndex, colIndex) : handleCellClick(rowIndex, colIndex)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, rowIndex, colIndex)}
                      onMouseEnter={(e) => {
                        if (!isValidMove && !isSelected && !animation) {
                          e.target.style.filter = 'brightness(110%)';
                          e.target.style.transform = 'scale(1.02)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.filter = 'brightness(100%)';
                        e.target.style.transform = 'scale(1)';
                      }}
                    >
                      {piece && (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            cursor: piece.owner === 'player' ? 'grab' : 'default',
                            transition: 'transform 0.2s ease',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          draggable={piece.owner === 'player' && currentPlayer === 'player'}
                          onDragStart={(e) => handleDragStart(e, rowIndex, colIndex)}
                          onMouseEnter={(e) => {
                            if (piece.owner === 'player' && currentPlayer === 'player') {
                              e.target.style.transform = 'scale(1.1)';
                            }
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.transform = 'scale(1)';
                          }}
                        >
                          <CharacterSprite 
                            type={piece.type} 
                            owner={piece.owner} 
                            skillUsed={piece.skillUsed}
                            animation={animation}
                            piece={piece}
                          />
                        </div>
                      )}
                      {isValidMove && !piece && (
                        <>
                          <div style={{
                            position: 'absolute',
                            inset: '20px',
                            backgroundColor: '#facc15',
                            opacity: 0.7,
                            borderRadius: '50%',
                            animation: 'moveIndicator 2s infinite'
                          }}></div>
                          {/* Particle effect for valid moves */}
                          <div style={{
                            position: 'absolute',
                            inset: '15px',
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, #fbbf24 0%, transparent 70%)',
                            animation: 'sparkle 1.5s infinite ease-in-out'
                          }}></div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            </div>
          </div>
        </div>

        {/* Side Panel - Right */}
        <div style={{
          width: window.innerWidth < 1024 ? '100%' : '280px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          flexShrink: 0
        }}>
          {/* Game Status */}
          <div style={panelStyle}>
            <h2 style={panelTitleStyle}>◊ BATTLE STATUS ◊</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{
                padding: '6px',
                borderRadius: '4px',
                fontSize: '0.9rem',
                backgroundColor: currentPlayer === 'player' ? '#7c3aed' : '#374151',
                color: currentPlayer === 'player' ? '#fed7aa' : '#9ca3af',
                transition: 'all 0.3s ease'
              }}>
                ⚔ PLAYER: {currentPlayer === 'player' ? 'ACTIVE' : 'WAITING'}
              </div>
              <div style={{
                padding: '6px',
                borderRadius: '4px',
                fontSize: '0.9rem',
                backgroundColor: currentPlayer === 'ai' ? '#dc2626' : '#374151',
                color: currentPlayer === 'ai' ? '#fed7aa' : '#9ca3af',
                animation: currentPlayer === 'ai' ? 'pulse 2s infinite' : 'none',
                transition: 'all 0.3s ease'
              }}>
                ☠ AI: {currentPlayer === 'ai' ? 'CALCULATING...' : 'STANDBY'}
              </div>
            </div>
          </div>

          {/* Controls */}
          {selectedPiece && currentPlayer === 'player' && (
            <div style={panelStyle}>
              <h3 style={panelTitleStyle}>
                ◊ {CHARACTERS[selectedPiece.piece.type].name.toUpperCase()} ◊
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button
                  onClick={toggleSkillMode}
                  disabled={selectedPiece.piece.skillUsed}
                  style={{
                    ...skillButtonStyle,
                    backgroundColor: selectedPiece.piece.skillUsed ? '#6b7280' : undefined,
                    cursor: selectedPiece.piece.skillUsed ? 'not-allowed' : 'pointer',
                    opacity: selectedPiece.piece.skillUsed ? 0.5 : 1
                  }}
                  onMouseEnter={(e) => {
                    if (!selectedPiece.piece.skillUsed) {
                      e.target.style.transform = 'translateY(-2px)';
                      e.target.style.boxShadow = '0 6px 12px -2px rgba(0, 0, 0, 0.2)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = 'translateY(0)';
                    e.target.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
                  }}
                >
                  {selectedPiece.piece.skillUsed 
                    ? '✗ SKILL USED' 
                    : skillMode 
                      ? `✨ ${CHARACTERS[selectedPiece.piece.type].skill.toUpperCase()}` 
                      : `🔮 USE ${CHARACTERS[selectedPiece.piece.type].skill.toUpperCase()}`
                  }
                </button>
                <div style={{ 
                  fontSize: '0.7rem', 
                  color: '#a78bfa', 
                  textAlign: 'center',
                  textShadow: '1px 1px 0px rgba(0,0,0,0.5)'
                }}>
                  {skillMode ? '⟡ SKILL ACTIVE ⟡' : '⟡ NORMAL MODE ⟡'}
                </div>
              </div>
            </div>
          )}

          {/* Character Guide */}
          <div style={panelStyle}>
            <h3 style={panelTitleStyle}>◊ CHAMPIONS ◊</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.7rem' }}>
              {Object.entries(CHARACTERS).map(([key, char]) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: '20px', height: '20px', flexShrink: 0 }}>
                    <CharacterSprite type={key} owner="player" skillUsed={false} piece={{}} />
                  </div>
                  <span style={{ color: '#fed7aa', fontWeight: 'bold', minWidth: '50px' }}>{char.name.toUpperCase()}</span>
                  <span style={{ color: '#a78bfa', fontSize: '0.65rem' }}>{char.skill}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Battle Log */}
          <div style={panelStyle}>
            <h3 style={panelTitleStyle}>◊ BATTLE LOG ◊</h3>
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '2px', 
              fontSize: '0.7rem', 
              maxHeight: '120px', 
              overflowY: 'auto' 
            }}>
              {gameLog.map((log, index) => (
                <div key={index} style={{ color: '#d8b4fe', opacity: 1 - (index * 0.1) }}>{log}</div>
              ))}
            </div>
            <div style={{
              fontSize: '0.6rem',
              color: '#a78bfa',
              textAlign: 'center',
              marginTop: '4px',
              fontStyle: 'italic'
            }}>
              Columns: a-f | Rows: 1-6
            </div>
          </div>

          {/* Reset Button */}
          <button
            onClick={resetGame}
            style={{
              ...buttonStyle,
              background: 'linear-gradient(to right, #ea580c, #dc2626)',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
            }}
            onMouseEnter={(e) => {
              e.target.style.background = 'linear-gradient(to right, #c2410c, #b91c1c)';
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 6px 12px -2px rgba(0, 0, 0, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.target.style.background = 'linear-gradient(to right, #ea580c, #dc2626)';
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            }}
          >
            ◊ NEW BATTLE ◊
          </button>
        </div>
      </div>

      {/* Victory Modal */}
      {gameOver && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.9)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50,
          animation: 'fadeIn 0.5s ease-in-out'
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #581c87, #4338ca, #000000)',
            border: '4px solid #fb923c',
            borderRadius: '8px',
            padding: '32px',
            textAlign: 'center',
            maxWidth: '400px',
            animation: 'victoryPulse 2s infinite'
          }}>
            <h2 style={{
              fontSize: '2.5rem',
              fontWeight: 'bold',
              marginBottom: '16px',
              color: 'white',
              textShadow: '2px 2px 0px #ff6600, 4px 4px 0px #cc3300',
              animation: winner === 'player' ? 'victoryGlow 2s infinite' : winner === 'stalemate' ? 'stalemateGlow 2s infinite' : 'defeatShake 1s ease-in-out'
            }}>
              {winner === 'player' ? '◊ VICTORY ◊' : winner === 'stalemate' ? '◊ STALEMATE ◊' : '◊ DEFEAT ◊'}
            </h2>
            <p style={{
              fontSize: '1rem',
              color: '#fb923c',
              marginBottom: '24px',
              textShadow: '1px 1px 0px rgba(0,0,0,0.5)'
            }}>
              {winner === 'player' 
                ? 'THE REALM BOWS TO YOUR MASTERY!' 
                : winner === 'stalemate'
                ? 'THE MYSTICAL FORCES ARE IN PERFECT BALANCE!'
                : 'DARKNESS CONSUMES THE REALM...'}
            </p>
            <button
              onClick={resetGame}
              style={{
                padding: '12px 24px',
                background: 'linear-gradient(to right, #ea580c, #dc2626)',
                color: 'white',
                fontWeight: 'bold',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '1rem',
                fontFamily: 'Courier New, monospace',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                transition: 'all 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.background = 'linear-gradient(to right, #c2410c, #b91c1c)';
                e.target.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.target.style.background = 'linear-gradient(to right, #ea580c, #dc2626)';
                e.target.style.transform = 'scale(1)';
              }}
            >
              ◊ BATTLE AGAIN ◊
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
        
        @keyframes validMovePulse {
          0%, 100% { 
            box-shadow: inset 0 0 0 3px #facc15, 0 0 15px #facc15;
            transform: scale(1);
          }
          25% { 
            box-shadow: inset 0 0 0 4px #f59e0b, 0 0 30px #f59e0b;
            transform: scale(1.05);
          }
          50% { 
            box-shadow: inset 0 0 0 5px #eab308, 0 0 40px #eab308, 0 0 60px #fbbf24;
            transform: scale(1.08);
          }
          75% { 
            box-shadow: inset 0 0 0 4px #f59e0b, 0 0 30px #f59e0b;
            transform: scale(1.05);
          }
        }
        
        @keyframes moveIndicator {
          0%, 100% { 
            transform: scale(0.8) rotate(0deg);
            opacity: 0.7;
            background: #facc15;
          }
          25% { 
            transform: scale(1.1) rotate(90deg);
            opacity: 0.5;
            background: #f59e0b;
          }
          50% { 
            transform: scale(1.4) rotate(180deg);
            opacity: 0.3;
            background: #eab308;
          }
          75% { 
            transform: scale(1.1) rotate(270deg);
            opacity: 0.5;
            background: #f59e0b;
          }
        }
        
        @keyframes combatKill {
          0% { transform: scale(1) rotate(0deg); }
          15% { transform: scale(1.4) rotate(-15deg); filter: brightness(3) saturate(3) contrast(2); }
          30% { transform: scale(0.6) rotate(25deg); filter: brightness(0.3) hue-rotate(180deg); }
          45% { transform: scale(1.3) rotate(-10deg); filter: brightness(2.5) hue-rotate(90deg) saturate(2); }
          60% { transform: scale(0.8) rotate(15deg); filter: brightness(0.7) hue-rotate(270deg); }
          75% { transform: scale(1.2) rotate(-5deg); filter: brightness(2) hue-rotate(45deg) saturate(1.5); }
          90% { transform: scale(0.4) rotate(5deg); filter: brightness(0.2) invert(1); }
          100% { transform: scale(0) rotate(0deg); opacity: 0; }
        }
        
        @keyframes fireKill {
          0% { transform: scale(1); filter: hue-rotate(0deg); }
          25% { transform: scale(1.3); filter: hue-rotate(60deg) brightness(2) saturate(3); }
          50% { transform: scale(0.7); filter: hue-rotate(120deg) brightness(0.3); }
          75% { transform: scale(1.2); filter: hue-rotate(180deg) brightness(1.8); }
          100% { transform: scale(0) rotate(180deg); opacity: 0; filter: hue-rotate(360deg); }
        }
        
        @keyframes darkKill {
          0% { transform: scale(1); filter: brightness(1); }
          20% { transform: scale(1.1); filter: brightness(0.3) contrast(2); }
          40% { transform: scale(0.9); filter: brightness(0.1) invert(1); }
          60% { transform: scale(1.2); filter: brightness(0.5) sepia(1); }
          80% { transform: scale(0.8); filter: brightness(0.2) contrast(3); }
          100% { transform: scale(0); opacity: 0; filter: brightness(0); }
        }
        
        @keyframes skillKill {
          0% { transform: scale(1) rotate(0deg); }
          25% { transform: scale(1.15) rotate(90deg); filter: brightness(1.5) hue-rotate(90deg); }
          50% { transform: scale(0.85) rotate(180deg); filter: brightness(0.7) hue-rotate(180deg); }
          75% { transform: scale(1.1) rotate(270deg); filter: brightness(1.3) hue-rotate(270deg); }
          100% { transform: scale(0) rotate(360deg); opacity: 0; }
        }
        
        @keyframes adaptiveStrike {
          0%, 100% { transform: scale(1); filter: brightness(1) hue-rotate(0deg); }
          50% { transform: scale(1.2); filter: brightness(2) hue-rotate(45deg) saturate(2); }
        }
        
        @keyframes arcaneStep {
          0%, 100% { transform: scale(1); filter: brightness(1); opacity: 1; }
          25% { transform: scale(1.1); filter: brightness(1.5) blur(2px); opacity: 0.7; }
          50% { transform: scale(0.9); filter: brightness(2) blur(1px) hue-rotate(180deg); opacity: 0.5; }
          75% { transform: scale(1.1); filter: brightness(1.5) blur(2px); opacity: 0.7; }
        }
        
        @keyframes shieldWall {
          0%, 100% { transform: scale(1); filter: brightness(1); }
          25% { transform: scale(1.1); filter: brightness(1.5) contrast(1.5); }
          50% { transform: scale(1.2); filter: brightness(2) contrast(2) saturate(0.5); }
          75% { transform: scale(1.1); filter: brightness(1.5) contrast(1.5); }
        }
        
        @keyframes dragonBreath {
          0%, 100% { transform: scale(1) rotate(0deg); filter: brightness(1) hue-rotate(0deg); }
          33% { transform: scale(1.3) rotate(5deg); filter: brightness(2) hue-rotate(60deg) saturate(3); }
          66% { transform: scale(1.1) rotate(-5deg); filter: brightness(1.8) hue-rotate(120deg) saturate(2); }
        }
        
        @keyframes luckyDodge {
          0%, 100% { transform: translateX(0) scale(1); opacity: 1; }
          25% { transform: translateX(-5px) scale(0.9); opacity: 0.8; }
          50% { transform: translateX(5px) scale(1.1); opacity: 0.6; }
          75% { transform: translateX(-3px) scale(0.95); opacity: 0.8; }
        }
        
        @keyframes darkInfluence {
          0%, 100% { transform: scale(1); filter: brightness(1) contrast(1); }
          20% { transform: scale(1.1); filter: brightness(0.5) contrast(2) invert(0.2); }
          40% { transform: scale(0.9); filter: brightness(0.3) contrast(3) invert(0.5); }
          60% { transform: scale(1.2); filter: brightness(0.7) contrast(2) invert(0.3); }
          80% { transform: scale(0.95); filter: brightness(0.4) contrast(2.5) invert(0.4); }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes victoryPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.02); }
        }
        
        @keyframes victoryGlow {
          0%, 100% { text-shadow: 2px 2px 0px #ff6600, 4px 4px 0px #cc3300; }
          50% { text-shadow: 2px 2px 0px #ffaa00, 4px 4px 0px #ff6600, 0 0 20px #ffaa00; }
        }
        
        @keyframes stalemateGlow {
          0%, 100% { text-shadow: 2px 2px 0px #6366f1, 4px 4px 0px #4338ca; }
          50% { text-shadow: 2px 2px 0px #8b5cf6, 4px 4px 0px #6366f1, 0 0 20px #8b5cf6; }
        }
        
        @keyframes defeatShake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
          20%, 40%, 60%, 80% { transform: translateX(2px); }
        }
        
        @keyframes promotion {
          0% { transform: scale(1) rotate(0deg); filter: brightness(1) hue-rotate(0deg); }
          10% { transform: scale(1.3) rotate(36deg); filter: brightness(2) hue-rotate(60deg) saturate(2); }
          20% { transform: scale(0.8) rotate(72deg); filter: brightness(3) hue-rotate(120deg) saturate(3); }
          30% { transform: scale(1.5) rotate(108deg); filter: brightness(2.5) hue-rotate(180deg) saturate(2.5); }
          40% { transform: scale(0.9) rotate(144deg); filter: brightness(3.5) hue-rotate(240deg) saturate(3); }
          50% { transform: scale(1.7) rotate(180deg); filter: brightness(4) hue-rotate(300deg) saturate(4); }
          60% { transform: scale(1.1) rotate(216deg); filter: brightness(3) hue-rotate(360deg) saturate(3); }
          70% { transform: scale(1.4) rotate(252deg); filter: brightness(2.5) hue-rotate(60deg) saturate(2.5); }
          80% { transform: scale(1.2) rotate(288deg); filter: brightness(2) hue-rotate(120deg) saturate(2); }
          90% { transform: scale(1.3) rotate(324deg); filter: brightness(1.5) hue-rotate(180deg) saturate(1.5); }
          100% { transform: scale(1) rotate(360deg); filter: brightness(1) hue-rotate(0deg) saturate(1); }
        }
        
        @keyframes abilityRecharge {
          0% { transform: scale(1); filter: brightness(1); }
          25% { transform: scale(1.2); filter: brightness(2) hue-rotate(90deg) saturate(2); }
          50% { transform: scale(0.9); filter: brightness(3) hue-rotate(180deg) saturate(3); }
          75% { transform: scale(1.1); filter: brightness(2.5) hue-rotate(270deg) saturate(2.5); }
          100% { transform: scale(1); filter: brightness(1.5) hue-rotate(360deg) saturate(1.2); }
        }
        
        @keyframes screenShake {
          0%, 100% { transform: translateX(0); }
          10% { transform: translateX(-5px) translateY(-2px); }
          20% { transform: translateX(5px) translateY(2px); }
          30% { transform: translateX(-3px) translateY(-1px); }
          40% { transform: translateX(3px) translateY(1px); }
          50% { transform: translateX(-2px) translateY(-1px); }
          60% { transform: translateX(2px) translateY(1px); }
          70% { transform: translateX(-1px); }
          80% { transform: translateX(1px); }
          90% { transform: translateX(-1px); }
        }
        
        @keyframes combatFlash {
          0% { filter: brightness(1); }
          50% { filter: brightness(1.5) saturate(2) contrast(1.5); }
          100% { filter: brightness(1); }
        }
        
        @keyframes epicGlow {
          0%, 100% { 
            box-shadow: 0 0 20px #fbbf24, inset 0 0 20px rgba(251, 191, 36, 0.3);
            filter: brightness(1);
          }
          50% { 
            box-shadow: 0 0 40px #f59e0b, 0 0 60px #eab308, inset 0 0 30px rgba(251, 191, 36, 0.5);
            filter: brightness(1.3) saturate(1.5);
          }
        }
        
        @keyframes sparkle {
          0%, 100% { 
            transform: scale(0.5) rotate(0deg);
            opacity: 0.3;
          }
          25% { 
            transform: scale(0.8) rotate(90deg);
            opacity: 0.7;
          }
          50% { 
            transform: scale(1.2) rotate(180deg);
            opacity: 1;
          }
          75% { 
            transform: scale(0.9) rotate(270deg);
            opacity: 0.5;
          }
        }

        /* Custom scrollbar for the rules scroll */
        div::-webkit-scrollbar {
          width: 8px;
        }
        
        div::-webkit-scrollbar-track {
          background: rgba(139, 69, 19, 0.2);
          border-radius: 4px;
        }
        
        div::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #8b4513, #d4af37);
          border-radius: 4px;
          border: 1px solid #5d4037;
        }
        
        div::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(180deg, #5d4037, #8b4513);
        }
      `}</style>
    </div>
  );
};

export default RealmWars;