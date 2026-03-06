import './CreateCourse.css';

function CreateCourse() {
	return (
		<section className="create-course-page" aria-label="Create course page">
			<div className="create-course-shell">
				<header className="create-course-header">
					<p className="create-course-eyebrow">Course Authoring</p>
					<h1 className="create-course-title">Create a New Course</h1>
					<p className="create-course-subtitle">
						Build the course structure first. Submission, validation, and lesson management will be added later.
					</p>
				</header>

				<form className="create-course-form">
					<div className="create-course-field-group">
						<label className="create-course-label" htmlFor="course-title">
							Course Title
						</label>
						<input
							id="course-title"
							name="title"
							type="text"
							className="create-course-input"
							placeholder="Enter a course title"
						/>
					</div>

					<div className="create-course-field-group">
						<label className="create-course-label" htmlFor="course-description">
							Description
						</label>
						<textarea
							id="course-description"
							name="description"
							className="create-course-textarea"
							rows="5"
							placeholder="Write a short overview for this course"
						/>
					</div>

					<div className="create-course-form-row">
						<div className="create-course-field-group">
							<label className="create-course-label" htmlFor="course-difficulty">
								Difficulty
							</label>
							<select
								id="course-difficulty"
								name="difficulty"
								className="create-course-select"
								defaultValue=""
							>
								<option value="" disabled>
									Select difficulty
								</option>
								<option value="beginner">Beginner</option>
								<option value="intermediate">Intermediate</option>
								<option value="advanced">Advanced</option>
							</select>
						</div>
					</div>

					<div className="create-course-actions">
						<button type="button" className="create-course-primary-btn">
							Create Course
						</button>
					</div>
				</form>
			</div>
		</section>
	);
}

export default CreateCourse;
